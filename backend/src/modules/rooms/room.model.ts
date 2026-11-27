import mongoose, { Document, Schema } from 'mongoose';

export interface IRoom extends Document {
  _id: mongoose.Types.ObjectId;
  coupleId: mongoose.Types.ObjectId;
  name: string;
  activeMedia: {
    provider: 'youtube' | 'instagram' | null;
    mediaId: string | null;
    title?: string | null;
    status: 'playing' | 'paused' | 'idle';
    position: number;
    updatedBy: mongoose.Types.ObjectId | null;
    updatedAt: Date | null;
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

const roomSchema = new Schema<IRoom>(
  {
    coupleId: {
      type: Schema.Types.ObjectId,
      ref: 'Couple',
      required: true,
      unique: true,
    },
    name: {
      type: String,
      default: 'Our Space',
    },
    activeMedia: {
      type: {
        provider: { type: String, enum: ['youtube', 'instagram', null], default: null },
        mediaId: { type: String, default: null },
        title: { type: String, default: null },
        status: { type: String, enum: ['playing', 'paused', 'idle'], default: 'idle' },
        position: { type: Number, default: 0 },
        updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        updatedAt: { type: Date, default: null },
      },
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  },
);

// coupleId uniqueness enforced by unique:true above


export const Room = mongoose.model<IRoom>('Room', roomSchema);
