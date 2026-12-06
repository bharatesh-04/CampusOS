import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "30s", target: 50 },
    { duration: "2m", target: 100 },
    { duration: "30s", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<300"],
  },
};

const baseUrl = __ENV.CAMPUSOS_API_URL || "http://localhost:8080";
const tenantId = __ENV.CAMPUSOS_TENANT_ID;
const accessToken = __ENV.CAMPUSOS_ACCESS_TOKEN;

export default function () {
  const response = http.get(`${baseUrl}/api/v1/students?page=0&size=20`, {
    headers: {
      "X-Tenant-ID": tenantId,
      Authorization: `Bearer ${accessToken}`,
    },
  });
  check(response, {
    "students list responds": (value) => value.status === 200,
  });
  sleep(0.1);
}
