import OpenAI from 'openai';

export async function generateNarrative(input: {
  anxietyScore: number;
  runwayMonths: number;
  burnRate: number;
  netWorth: number;
  topAlerts: string[];
}) {
  if (process.env.ENABLE_OPENAI_NARRATIVE !== 'true') {
    return {
      enabled: false,
      narrative: 'OpenAI narrative is disabled. Set ENABLE_OPENAI_NARRATIVE=true to enable.'
    };
  }

  if (!process.env.OPENAI_API_KEY) {
    return {
      enabled: false,
      narrative: 'OpenAI narrative requested but OPENAI_API_KEY is missing.'
    };
  }

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const response = await client.responses.create({
    model: 'gpt-4.1-mini',
    input: `You are a financial clarity assistant. Give a concise, actionable narrative in under 140 words.\nAnxiety: ${input.anxietyScore}\nRunway: ${input.runwayMonths}\nBurn rate: ${input.burnRate}\nNet worth: ${input.netWorth}\nAlerts: ${input.topAlerts.join('; ')}`
  });

  return {
    enabled: true,
    narrative: response.output_text || 'No narrative generated.'
  };
}
