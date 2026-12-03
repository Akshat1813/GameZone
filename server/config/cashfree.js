import "dotenv/config";
import { Cashfree } from "cashfree-pg";
const clientId = process.env.CASHFREE_CLIENT_ID;
const clientSecret = process.env.CASHFREE_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  throw new Error("Cashfree API credentials are missing in .env file.");
}

const cashfree = new Cashfree(Cashfree.SANDBOX, clientId, clientSecret);

export default cashfree;
