import 'server-only';
import mongoose, { Schema } from 'mongoose';
import { TASK_STATUSES, type TaskRecord } from '@/features/tasks/types/task.types';
import { getServerEnv } from '@/lib/config/env';
import { connectToDatabase } from '@/lib/database/mongodb';
import { getPlaceholderStore } from '@/lib/placeholder/store';

function isMongoConfigured(): boolean {
  return getServerEnv().MONGODB_URI !== undefined;
}

type TaskDoc = TaskRecord & { _id: mongoose.Types.ObjectId };

const taskSchema = new Schema<TaskDoc>(
  {
    id: { type: String, required: true, unique: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    summary: { type: String, default: '' },
    description: { type: String, default: '' },
    notes: { type: String, default: '' },
    deadline: { type: String, default: null },
    status: { type: String, enum: TASK_STATUSES, required: true },
    statusSource: { type: String, enum: ['user', 'system'], required: true },
    statusBeforeDelay: { type: String, enum: ['not-started', 'in-progress', 'on-hold', null], default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
taskSchema.index({ userId: 1, deadline: 1 });

async function getTaskModel() {
  await connectToDatabase();
  return (mongoose.models.WellNestTask as mongoose.Model<TaskDoc> | undefined)
    ?? mongoose.model<TaskDoc>('WellNestTask', taskSchema);
}

function toTask(doc: TaskDoc): TaskRecord {
  return {
    id: doc.id,
    userId: doc.userId,
    name: doc.name,
    summary: doc.summary ?? '',
    description: doc.description ?? '',
    notes: doc.notes ?? '',
    deadline: doc.deadline ?? null,
    status: doc.status,
    statusSource: doc.statusSource,
    statusBeforeDelay: doc.statusBeforeDelay ?? null,
    completedAt: doc.completedAt ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export const taskRepository = {
  async listByUser(userId: string): Promise<TaskRecord[]> {
    if (!isMongoConfigured()) return getPlaceholderStore().tasks.filter((task) => task.userId === userId);
    const Task = await getTaskModel();
    const rows = await Task.find({ userId }).lean();
    return (rows as TaskDoc[]).map(toTask);
  },

  async findById(userId: string, taskId: string): Promise<TaskRecord | undefined> {
    if (!isMongoConfigured()) {
      return getPlaceholderStore().tasks.find((task) => task.id === taskId && task.userId === userId);
    }
    const Task = await getTaskModel();
    const row = await Task.findOne({ id: taskId, userId }).lean();
    return row ? toTask(row as TaskDoc) : undefined;
  },

  async insert(record: TaskRecord): Promise<void> {
    if (!isMongoConfigured()) {
      getPlaceholderStore().tasks.push(record);
      return;
    }
    const Task = await getTaskModel();
    await Task.create(record);
  },

  async update(userId: string, taskId: string, patch: Partial<TaskRecord>): Promise<void> {
    if (!isMongoConfigured()) {
      const task = getPlaceholderStore().tasks.find((candidate) => candidate.id === taskId && candidate.userId === userId);
      if (task) Object.assign(task, patch);
      return;
    }
    const Task = await getTaskModel();
    await Task.updateOne({ id: taskId, userId }, { $set: patch });
  },

  async delete(userId: string, taskId: string): Promise<void> {
    if (!isMongoConfigured()) {
      const store = getPlaceholderStore();
      store.tasks = store.tasks.filter((task) => !(task.id === taskId && task.userId === userId));
      return;
    }
    const Task = await getTaskModel();
    await Task.deleteOne({ id: taskId, userId });
  },

  async deleteMany(userId: string, taskIds: string[]): Promise<void> {
    if (taskIds.length === 0) return;
    if (!isMongoConfigured()) {
      const ids = new Set(taskIds);
      const store = getPlaceholderStore();
      store.tasks = store.tasks.filter((task) => task.userId !== userId || !ids.has(task.id));
      return;
    }
    const Task = await getTaskModel();
    await Task.deleteMany({ userId, id: { $in: taskIds } });
  },
};
