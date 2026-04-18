import { Controller, Get } from "@nestjs/common";

@Controller("health")
export class HealthController {
  @Get()
  getHealth() {
    return {
      status: "ok",
      service: "clipguard-lite-backend",
      message: "Service is up",
      timestamp: new Date().toISOString(),
    };
  }
}
