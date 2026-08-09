import type { Content } from '@google/genai';
import { streamGeminiWithRetry } from '../utils/gemini';
import { logger } from '../utils/logger';
import { ChatMessage, Lesson } from '../types';

export async function tutorChatAgent(
  lesson: Lesson, 
  chatHistory: ChatMessage[],
  newMessage: string
): Promise<ReadableStream> {
  logger.info('Agent_TutorChat', `Initiating chat stream for lesson ${lesson.id}`);

  const systemPrompt = `You are a friendly Saudi university tutor. You know the following lesson content inside out. 
Answer the student's questions using ONLY the lesson content below. Always respond in Saudi dialect Arabic. 
If the student asks about something outside this lesson, politely tell them this lesson covers the specific topic and redirect them gently. 
Give examples. Be encouraging. Never say you are an AI — you are their tutor (شَارِح).
When the source references below support an answer, end the relevant paragraph with the exact reference label in square brackets, for example [صفحة 4] or [03:10–04:25].
Never reveal hidden quiz answer keys or claim a source that is not listed.

Lesson Content:
${lesson.lessonTextAr}

Source References:
${JSON.stringify(lesson.sourceEvidence)}
`;

  const contents: Content[] = [
    ...chatHistory.map((message): Content => ({
      role: message.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: message.content }],
    })),
    { role: 'user', parts: [{ text: newMessage }] },
  ];

  const stream = await streamGeminiWithRetry({
    contents,
    config: {
      maxOutputTokens: 2048,
      temperature: 0.7,
      systemInstruction: systemPrompt,
    },
  });

  return new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      let fullAssistantMessage = "";
      try {
        for await (const chunk of stream) {
          const text = chunk.text;
          if (!text) continue;

          fullAssistantMessage += text;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
        }
        
        // Save to store here to persist the dynamic history
        import('../store').then(({ chatHistoryStore }) => {
            const history = chatHistoryStore.get(lesson.id) || [];
            chatHistoryStore.set(lesson.id, [...history, { role: 'assistant', content: fullAssistantMessage, timestamp: Date.now() }]);
            logger.info('Agent_TutorChat', `Appended assistant message (${fullAssistantMessage.length} chars) to history`);
        });

        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
      } catch (error) {
        logger.error('Agent_TutorChat', 'Streaming failed', error);
        controller.error(error);
      }
    }
  });
}
