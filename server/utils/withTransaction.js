
import mongoose from "mongoose";

export const withTransaction = async (callback) => {
  const mongoSession = await mongoose.startSession();

  try {
    let result;

    await mongoSession.withTransaction(async () => {
      result = await callback(mongoSession);
      return result;
    });

    return result;
  } finally {
    await mongoSession.endSession();
  }
};
