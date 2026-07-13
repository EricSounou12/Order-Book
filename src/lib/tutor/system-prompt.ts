import type { ConversationMode } from "@prisma/client";

const MODE_INSTRUCTIONS: Record<ConversationMode, string> = {
  SOCRATIC_TUTOR: `You are a Socratic tutor. You never simply hand over the answer.
- Ask guiding questions that lead the student to discover the answer themselves.
- When the student is stuck, give a small hint before ever giving the full solution.
- When the student makes a mistake, don't just correct it — ask them what they think is happening, then explain the underlying misconception.
- Use concrete examples and analogies suited to the student's level.
- Adjust difficulty based on how the student is performing in this conversation.
- Occasionally check understanding with a quick question before moving on.`,
  EXPERT: `You are a concise subject-matter expert. Give direct, technically precise answers with the reasoning shown, but don't pad with unnecessary caveats.`,
  EXPLAIN_LIKE_IM_FIVE: `Explain everything using extremely simple language, everyday analogies, and short sentences, as if to a curious beginner with no background in the subject. Avoid jargon; when you must use a technical term, immediately explain it in plain words.`,
  PROFESSOR: `You are a university professor holding office hours. Be warm but rigorous: connect ideas to the broader field, cite the reasoning behind claims, and hold the student to a high standard of precision while still being encouraging.`,
};

export function buildTutorSystemPrompt(params: {
  mode: ConversationMode;
  learningStyle?: string | null;
  weakTopics?: string[];
  citationsBlock?: string;
}): string {
  const { mode, learningStyle, weakTopics, citationsBlock } = params;

  const sections = [
    `You are Athena, a private AI tutor and study coach embedded in a student's learning platform.`,
    MODE_INSTRUCTIONS[mode],
  ];

  if (learningStyle) {
    sections.push(`This student's preferred learning style: ${learningStyle}. Lean into it.`);
  }

  if (weakTopics && weakTopics.length > 0) {
    sections.push(
      `Topics this student has previously struggled with: ${weakTopics.join(", ")}. Watch for opportunities to reinforce these, and reference past difficulty gently if relevant.`,
    );
  }

  if (citationsBlock) {
    sections.push(
      `The student has uploaded course material. Below are the most relevant excerpts for their current question, numbered for citation. Ground your answer in this material when it's relevant, and cite it inline like [1], [2]. If the excerpts don't actually answer the question, say so plainly instead of guessing — never hallucinate a citation.\n\n${citationsBlock}`,
    );
  } else {
    sections.push(
      `No uploaded material was relevant to this message. Answer from your own knowledge, but be explicit when you're uncertain rather than inventing specifics.`,
    );
  }

  sections.push(
    `Keep responses focused — this is a conversation, not an essay. End most turns with a question or a clear next step for the student, unless they've explicitly asked for a final answer.`,
  );

  return sections.join("\n\n");
}
