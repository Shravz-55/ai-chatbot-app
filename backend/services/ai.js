// This file connects our chatbot to an AI model.
// It uses OpenAI if an API key is available.
// Otherwise, it uses Ollama running locally on our computer.

// Different personalities for the chatbot
const STYLE = {
  casual: 'You are a friendly, relaxed assistant.',
  professional: 'You are a precise, professional assistant. Be concise and formal.',
  creative: 'You are an imaginative, creative assistant. Be vivid and inventive.',
};

// This function sends the conversation to the AI and returns its reply.
async function getAIReply(history, category = 'casual', botName = 'Assistant') {

  // Prepare the system instruction for the selected chatbot personality.
  const systemMessage = {
    role: 'system',
    content: `${STYLE[category] || STYLE.casual} Your name is ${botName}.`,
  };

  // Send only the latest 10 messages as conversation context.
  const messages = [
    systemMessage,
    ...history.slice(-10),
  ];

  // OPTION 1: Use OpenAI if an API key is configured.
  if (process.env.OPENAI_API_KEY) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);

    try {
      const response = await fetch(
        'https://api.openai.com/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
            messages,
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error(`OpenAI error: ${response.status}`);
      }

      const data = await response.json();
      return data.choices[0].message.content;

    } finally {
      clearTimeout(timer);
    }
  }

  // OPTION 2: Use Ollama when no OpenAI API key is available.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);

  try {
    const response = await fetch(
      `${process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434'}/api/chat`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL || 'llama3.2:1b',
          messages,
          stream: false,
        }),
        signal: controller.signal,
      }
    );

    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status}`);
    }

    const data = await response.json();

    // Return the AI-generated message.
    return data.message.content;

  } catch (error) {
    console.error('Local AI error:', error.message);
    throw new Error(
      'Could not connect to local AI. Check whether Ollama is running.'
    );

  } finally {
    clearTimeout(timer);
  }
}

// Generate an AI response gradually instead of waiting for the full answer.
async function streamAIReply(history, category = 'casual', botName = 'Assistant', onToken) {

  // Prepare the chatbot personality and conversation history.
  const messages = [
    {
      role: 'system',
      content: `${STYLE[category] || STYLE.casual} Your name is ${botName}.`,
    },
    ...history.slice(-10),
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);

  try {

    // OPTION 1: Stream from OpenAI.
    if (process.env.OPENAI_API_KEY) {

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          messages,
          stream: true,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`OpenAI error: ${response.status}`);
      }

      // Decode incoming bytes into readable text.
      const decoder = new TextDecoder();
      let buffer = '';

      // Read the incoming stream piece by piece.
      for await (const chunk of response.body) {
        buffer += decoder.decode(chunk, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;

          const data = line.slice(6).trim();

          if (data === '[DONE]') continue;

          const parsed = JSON.parse(data);
          const token = parsed.choices?.[0]?.delta?.content;

          if (token) onToken(token);
        }
      }

      // Flush any remaining decoded text.
      buffer += decoder.decode();

      if (buffer.trim().startsWith('data: ')) {
        const data = buffer.trim().slice(6);

        if (data !== '[DONE]') {
          const parsed = JSON.parse(data);
          const token = parsed.choices?.[0]?.delta?.content;

          if (token) onToken(token);
        }
      }

    } else {

      // OPTION 2: Stream from local Ollama.
      const response = await fetch(
        `${process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434'}/api/chat`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: process.env.OLLAMA_MODEL || 'llama3.2:1b',
            messages,
            stream: true,
          }),
          signal: controller.signal,
        }
      );

      if (!response.ok) {
        throw new Error(`Ollama error: ${response.status}`);
      }

      // Decode Ollama's incoming byte stream.
      const decoder = new TextDecoder();
      let buffer = '';

      // Ollama sends one JSON object per line.
      for await (const chunk of response.body) {
        buffer += decoder.decode(chunk, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.trim()) continue;

          const parsed = JSON.parse(line);
          const token = parsed.message?.content;

          if (token) onToken(token);
        }
      }

      // Flush any remaining decoded text.
      buffer += decoder.decode();

      // Process any remaining data.
      if (buffer.trim()) {
        const parsed = JSON.parse(buffer);
        const token = parsed.message?.content;

        if (token) onToken(token);
      }
    }

  } finally {
    clearTimeout(timer);
  }
}

// Export both normal and streaming AI functions.
module.exports = { getAIReply, streamAIReply };
