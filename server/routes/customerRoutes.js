
import express from "express";
import {
  getAllCustomers,
  getCustomerById,
  updateCustomer,
} from "../controllers/customerController.js";
import { auth } from "../middlewares/authMiddleware.js";
import { adminOnly } from "../middlewares/adminMiddleware.js";

const router = express.Router();


router.get("/", auth, adminOnly, getAllCustomers);
router.get("/:customerId", auth, adminOnly, getCustomerById);
router.put("/:customerId", auth, adminOnly, updateCustomer);

export default router;
