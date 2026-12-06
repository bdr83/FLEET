import { Module } from '@nestjs/common';
import { DbService } from './db/db.service';
import { HealthController } from './health/health.controller';
import { TasksController } from './tasks/tasks.controller';
import { AuthController } from './auth/auth.controller';
import { OtpService, SMS_SENDER } from './auth/otp.service';
import { smsSenderFromEnv } from './auth/sms';
import { MAIL_SENDER, mailSenderFromEnv } from './auth/mail';
import { PasswordService } from './auth/password.service';
import { MfaService } from './auth/mfa.service';
import { SessionService } from './auth/session.service';
import { AuthGuard } from './auth/auth.guard';
import { TenantsController } from './tenants/tenants.controller';
import { MembersController } from './members/members.controller';
import { OrgController } from './org/org.controller';
import { AssetsController } from './fleet/assets.controller';
import { WorkersController } from './fleet/workers.controller';
import { DocumentsController } from './fleet/documents.controller';
import { DriverController } from './driver/driver.controller';
import { DispatchController } from './dispatch/dispatch.controller';
import { TrackingController } from './tracking/tracking.controller';
import { TelematicsController, TelematicsIngestController } from './telematics/telematics.controller';
import { VehicleProfileController } from './fleet/vehicle-profile.controller';
import { InspectionsController } from './maint/inspections.controller';
import { TelematicsService } from './telematics/telematics.service';
import { AlertsService } from './telematics/alerts.service';
import { AlertsController } from './telematics/alerts.controller';
import { ReportsController } from './reports/reports.controller';
import { CustomersController } from './crm/customers.controller';
import { ContractsController } from './crm/contracts.controller';
import { PortalController } from './crm/portal.controller';
import { MaintenanceController } from './maint/maintenance.controller';
import { ExpensesController } from './maint/expenses.controller';
import { InvoicesController } from './billing/invoices.controller';
import { PaymentsController } from './billing/payments.controller';
import { SettlementsController } from './billing/settlements.controller';
import { DeliveryController } from './sectors/delivery/delivery.controller';
import { ConcreteController } from './sectors/concrete/concrete.controller';
import { ConcreteConstantsController } from './sectors/concrete/constants.controller';
import { StaffingController } from './sectors/staffing/staffing.controller';
import { StaffingHorizonService } from './sectors/staffing/staffing-horizon.service';
import { PlatformController } from './platform/platform.controller';
import { PlatformGuard } from './platform/platform.guard';
import { SubscriptionService } from './platform/subscription.service';
import { InternalController } from './sectors/internal/internal.controller';
import { InternalOfficeController } from './sectors/internal/office.controller';
import { DistributionController } from './sectors/distribution/distribution.controller';
import { FreightController } from './sectors/freight/freight.controller';
import { ColdchainController } from './sectors/coldchain/coldchain.controller';
import { CourierController } from './sectors/courier/courier.controller';
import { WarehouseController } from './sectors/warehouse/warehouse.controller';
import { EcommerceController, EcomApiController } from './sectors/ecommerce/ecommerce.controller';
import { ShuttleController } from './sectors/shuttle/shuttle.controller';
import { SchoolController } from './sectors/school/school.controller';
import { TaxiController } from './sectors/taxi/taxi.controller';
import { TourController } from './sectors/tour/tour.controller';
import { OilgasController } from './sectors/oilgas/oilgas.controller';
import { CranesController } from './sectors/cranes/cranes.controller';
import { WasteController } from './sectors/waste/waste.controller';
import { UtilitiesController } from './sectors/utilities/utilities.controller';
import { SecurityController } from './sectors/security/security.controller';
import { PestController } from './sectors/pest/pest.controller';
import { LandscapeController } from './sectors/landscape/landscape.controller';
import { EquipmentController } from './sectors/equipment/equipment.controller';
import { RentalController } from './sectors/rental/rental.controller';
import { ServiceController } from './sectors/service/service.controller';
import { MovingController } from './sectors/moving/moving.controller';
import { ContainersController } from './sectors/containers/containers.controller';
import { TankersController } from './sectors/tankers/tankers.controller';
import { TrackController } from './sectors/delivery/track.controller';
import { FilesController, MAX_FILE_BYTES } from './files/files.controller';
import { raw } from 'express';
import { MiddlewareConsumer, NestModule, RequestMethod } from '@nestjs/common';
import { MaintenanceService } from './maintenance/maintenance.service';

@Module({
  controllers: [HealthController, AuthController, TenantsController, PlatformController, MembersController, OrgController, AssetsController, VehicleProfileController, WorkersController, DocumentsController, DriverController, DispatchController, TrackingController, TelematicsController, TelematicsIngestController, AlertsController, ReportsController, CustomersController, ContractsController, PortalController, MaintenanceController, InspectionsController, ExpensesController, InvoicesController, PaymentsController, SettlementsController, DeliveryController, ConcreteController, ConcreteConstantsController, StaffingController, InternalController, InternalOfficeController, DistributionController, FreightController, ColdchainController, CourierController, WarehouseController, EcommerceController, EcomApiController, ShuttleController, EquipmentController, RentalController, ServiceController, MovingController, ContainersController, TankersController, SchoolController, TaxiController, TourController, OilgasController, CranesController, WasteController, UtilitiesController, SecurityController, PestController, LandscapeController, TrackController, FilesController, TasksController],
  providers: [
    DbService,
    OtpService,
    PasswordService,
    MfaService,
    SessionService,
    AuthGuard,
    MaintenanceService,
    StaffingHorizonService,
    SubscriptionService,
    PlatformGuard,
    TelematicsService,
    AlertsService,
    { provide: SMS_SENDER, useFactory: () => smsSenderFromEnv() },
    { provide: MAIL_SENDER, useFactory: () => mailSenderFromEnv() },
  ],
})
export class AppModule implements NestModule {
  /** Raw image bodies for the driver's file upload only; every other route keeps the JSON parser. */
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MAX_FILE_BYTES })).forRoutes({ path: 'v1/driver/files', method: RequestMethod.POST });
  }
}
