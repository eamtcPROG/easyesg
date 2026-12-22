import { Module } from '@nestjs/common';
import { OrganizationModule } from './organization/organization.module';
import { EntityModule } from './entity/entity.module';
import { PeriodModule } from './period/period.module';
import { DisclosureModule } from './disclosure/disclosure.module';
import { CalculatorModule } from './calculator/calculator.module';
import { ValidationModule } from './validation/validation.module';
import { ComparativesModule } from './comparatives/comparatives.module';
import { ExportModule } from './export/export.module';
import { TraceModule } from './trace/trace.module';
import { AdvisorModule } from './advisor/advisor.module';
import { MonitorModule } from './monitor/monitor.module';
import { LocationModule } from './location/location.module';

/** Namespace barrel for `modules/core/*` (architecture.md §5.2, §6.7). */
@Module({
  imports: [
    OrganizationModule,
    EntityModule,
    PeriodModule,
    DisclosureModule,
    CalculatorModule,
    ValidationModule,
    ComparativesModule,
    ExportModule,
    TraceModule,
    AdvisorModule,
    MonitorModule,
    LocationModule,
  ],
})
export class CoreModule {}
