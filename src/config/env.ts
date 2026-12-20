import 'dotenv/config';

const getEnvValue = (key: string) => process.env[key];

export const getGeminiKey = () => ({
  gemini_api_key: getEnvValue('GEMINI_API_KEY'),
  gemini_model: getEnvValue('GEMINI_AI_MODEL'),
});
