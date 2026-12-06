import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 200,
  iterations: 200,
  maxDuration: "2m",
};

const baseUrl = __ENV.CAMPUSOS_API_URL || "http://localhost:8080";
const tenantId = __ENV.CAMPUSOS_TENANT_ID;
const accessToken = __ENV.CAMPUSOS_ACCESS_TOKEN;

export default function () {
  const key = `booking-contention-${__ENV.CAMPUSOS_SLOT_ID || "phase5"}`;
  const response = http.post(
    `${baseUrl}/api/v1/bookings`,
    JSON.stringify({
      roomId: __ENV.CAMPUSOS_ROOM_ID,
      title: "Contended booking",
      startsAt: __ENV.CAMPUSOS_STARTS_AT || "2026-12-05T09:00:00Z",
      endsAt: __ENV.CAMPUSOS_ENDS_AT || "2026-12-05T10:00:00Z",
      priority: 100,
    }),
    {
      headers: {
        "Content-Type": "application/json",
        "X-Tenant-ID": tenantId,
        Authorization: `Bearer ${accessToken}`,
        "Idempotency-Key": key,
      },
    }
  );

  check(response, {
    "only create or expected conflict": (value) =>
      value.status === 201 || value.status === 409,
  });
  sleep(0.05);
}
