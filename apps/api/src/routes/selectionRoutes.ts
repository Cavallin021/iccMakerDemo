import { Router, type RequestHandler } from 'express';
import { createSelection, getPendingSelections, markAsProcessed, deleteSelection } from '../controllers/selectionController';

export function createSelectionRoutes({ admin, canticos }: { admin: RequestHandler; canticos: RequestHandler }) {
  const router = Router();

  router.post('/', canticos, createSelection);
  router.get('/pending', admin, getPendingSelections);
  router.patch('/:id/processed', admin, markAsProcessed);
  router.delete('/:id', admin, deleteSelection);

  return router;
}
