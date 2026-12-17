import { observer } from "mobx-react-lite";
import { CompareButton } from "./compare-button/compare-button";
import { CrossSection } from "./cross-section/cross-section";
import { DataTable } from "./data-table/data-table";
import { SampleButton } from "./sample-button/sample-button";
import { Timeline } from "./timeline/timeline";
import { YearStepper } from "./year-stepper/year-stepper";
import "./simulation-view.scss";

/** The Simulation slot's layout. */
export const SimulationView = observer(function SimulationView() {
  return (
    <div className="collapse-simulation">
      <Timeline />
      <div className="collapse-controls">
        <YearStepper />
        <SampleButton />
        <CompareButton />
      </div>
      <div className="collapse-stage-row">
        <DataTable />
        <CrossSection />
      </div>
    </div>
  );
});
