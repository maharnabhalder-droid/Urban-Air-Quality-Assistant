/** POST /api/followup route handler. */

import { handleFollowUpRequest } from "../../../lib/services/adviceOrchestrator.mjs";
import { handleJsonPost } from "../../../lib/utils/requestUtils.mjs";

export async function POST(request) {
  return handleJsonPost(request, handleFollowUpRequest);
}
