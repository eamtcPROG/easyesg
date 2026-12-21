import { FIGURE_TREND, FigureTile, STATUS_MEANING, Stepper } from '../src/index';
import { Specimen } from './specimen';

const STEPS = [
  { key: 'confirm', name: 'Confirm it’s you' },
  { key: 'connect', name: 'Connect your app' },
  { key: 'codes', name: 'Save recovery codes' },
];

const COUNTS = [
  { meaning: STATUS_MEANING.WAITING, label: 'Awaiting an answer', figure: '2' },
  { meaning: STATUS_MEANING.INACTIVE, label: 'Not started', figure: '1' },
  { meaning: STATUS_MEANING.ATTENTION, label: 'In progress', figure: '2' },
  { meaning: STATUS_MEANING.DONE, label: 'Filed', figure: '1' },
  { meaning: STATUS_MEANING.PROBLEM, label: 'Overdue', figure: '0' },
];

/** The stepper at each of its places, and the figure tile in each of its states (tasks 286.5 and 286.6). */
export function FigureAndStepSpecimens() {
  return (
    <>
      <Specimen name="Stepper">
        {STEPS.map(({ key }, index) => (
          <Stepper
            key={key}
            label={`Two-step verification setup, at step ${index + 1}`}
            steps={STEPS}
            current={index + 1}
            position={`Step ${index + 1} of 3`}
            doneLabel="done"
          />
        ))}
      </Specimen>
      <Specimen name="Figure tile">
        <FigureTile
          label="Gross Scope 1"
          figure="73.52"
          unit="t CO₂e"
          origin="Worked out from your bills · factor set 2026.1, on December 16, 2026"
          comparison={{ label: 'Last year', value: '34.92 t CO₂e', trend: FIGURE_TREND.UP, change: 'Up 111%' }}
          warning="This figure went from 34.92 to 73.52. A large change may be correct, but a reader will question it. Check it, and explain it if it is right."
        />
        <FigureTile
          label="Gross location-based Scope 2"
          figure="342.52"
          unit="t CO₂e"
          comparison={{ label: 'Last year', value: '342.52 t CO₂e', trend: FIGURE_TREND.LEVEL, change: 'No change' }}
        />
        <FigureTile label="Gross Scope 3" empty="Not worked out yet" />
        <div className="counts">
          {COUNTS.map(({ meaning, label, figure }) => (
            <FigureTile key={meaning} meaning={meaning} label={label} figure={figure} />
          ))}
        </div>
      </Specimen>
    </>
  );
}
