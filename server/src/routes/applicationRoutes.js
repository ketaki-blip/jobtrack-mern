import { Router } from 'express';
import {
  listApplications,
  getApplication,
  createApplication,
  updateApplication,
  deleteApplication,
  getStats,
} from '../controllers/applicationController.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createApplicationSchema,
  updateApplicationSchema,
  listQuerySchema,
} from '../validators/schemas.js';

const router = Router();

router.use(requireAuth);

// /stats must come before /:id, otherwise "stats" is treated as an id
router.get('/stats', asyncHandler(getStats));
router.get('/', validate(listQuerySchema, 'query'), asyncHandler(listApplications));
router.post('/', validate(createApplicationSchema), asyncHandler(createApplication));
router.get('/:id', asyncHandler(getApplication));
router.patch('/:id', validate(updateApplicationSchema), asyncHandler(updateApplication));
router.delete('/:id', asyncHandler(deleteApplication));

export default router;
