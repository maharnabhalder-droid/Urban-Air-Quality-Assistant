/** POST /api/advice route handler. */

import { handleAdviceRequest } from "../../../lib/services/adviceOrchestrator.mjs";
import { handleJsonPost } from "../../../lib/utils/requestUtils.mjs";

export async function POST(request) {
  return handleJsonPost(request, handleAdviceRequest);
}
