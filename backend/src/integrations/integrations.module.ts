import { Global, Module } from '@nestjs/common';
import { IonRouterService } from './ionrouter.service';
import { PhotonService } from './photon.service';
import { SeedanceService } from './seedance.service';

@Global()
@Module({
  providers: [IonRouterService, PhotonService, SeedanceService],
  exports: [IonRouterService, PhotonService, SeedanceService],
})
export class IntegrationsModule {}
