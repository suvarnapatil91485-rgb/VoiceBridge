import { Router } from 'express';
import { validateTranslateRequest } from '../middleware/validateTranslate.js';
import { getTranslationConfigStatus, translateText } from '../services/translationService.js';

const router = Router();

router.get('/status', (req, res) => {
  const status = getTranslationConfigStatus();
  res.status(status.configured ? 200 : 503).json({
    success: status.configured,
    data: status,
  });
});

router.post('/', validateTranslateRequest, async (req, res, next) => {
  try {
    const { text, sourceLanguage, targetLanguage } = req.body;
    const result = await translateText({
      text: text.trim(),
      sourceLanguage: sourceLanguage.trim(),
      targetLanguage: targetLanguage.trim(),
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
