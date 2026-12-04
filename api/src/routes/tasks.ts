import { Router } from 'express';
import * as tasks from '../controllers/tasksController';
import { requireAuth } from '../middleware/requireAuth';

export const tasksRouter = Router();
tasksRouter.use(requireAuth);

tasksRouter.get('/', tasks.list);
tasksRouter.get('/:id', tasks.getOne);
tasksRouter.post('/', tasks.create);
tasksRouter.put('/:id', tasks.replace);
tasksRouter.patch('/:id', tasks.update);
tasksRouter.delete('/:id', tasks.remove);
