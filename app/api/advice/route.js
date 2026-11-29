import { NextResponse } from "next/server";
import { handleAdviceRequest } from "../../../lib/adviceHandler.mjs";
import { getClientIp, readJsonBody } from "../../../lib/requestUtils.mjs";

export async function POST(request) {
  const parsed = await readJsonBody(request);
  if (parsed.errorStatus) {
    return NextResponse.json(
      { detail: parsed.errorDetail },
      { status: parsed.errorStatus },
    );
  }

  const clientIp = getClientIp(request);
  const result = await handleAdviceRequest(parsed.data, clientIp);
  return NextResponse.json(result.body, { status: result.status });
}
