import { Router } from 'express';
import { z } from 'zod';
import { callAiTranslate, SUPPORTED_LANGUAGES } from '../services/aiBridge';

const router = Router();

router.get('/languages', (_req, res) => {
  return res.json({ languages: SUPPORTED_LANGUAGES });
});

const translateSchema = z.object({
  text: z.string().min(1).max(5000),
  sourceLanguage: z.string().default('en'),
  targetLanguages: z.array(z.string()).min(1).max(15),
  preserveParliamentaryTerms: z.boolean().default(true),
});

router.post('/translate', async (req, res, next) => {
  try {
    const body = translateSchema.parse(req.body);
    const result = await callAiTranslate(body);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
