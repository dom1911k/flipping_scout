import type { Nav } from '../App';
import { RowButton, Screen, Section } from '../components/ui';
import { UpdateCard } from '../components/Updates';

/** §10.2 Settings: me, gyms, exercises, meal times, reminders, targets, data and backup, updates. Rare things under More. */
export function SettingsScreen({ nav }: { nav: Nav }) {
  return (
    <Screen title="Settings" onBack={nav.back}>
      <UpdateCard />
      <RowButton title="You" detail="Height, born in, sex, how active" onClick={() => nav.open('me')} />
      <RowButton title="Gyms and equipment" detail="Bar, plates, dumbbells, bands, travel profile" onClick={() => nav.open('gyms')} />
      <RowButton title="Training" detail="Programme, days, Re-entry, what hurts" onClick={() => nav.open('trainingSettings')} />
      <RowButton title="Exercises" detail="Likes, set-up notes, your own" onClick={() => nav.open('exercises')} />
      <RowButton title="Earlier records" detail="Your best times from before" onClick={() => nav.open('records')} />
      <RowButton title="Meal times" detail="When you eat, and which meals count" onClick={() => nav.open('mealTimes')} />
      <RowButton title="Reminders" detail="A quiet nudge if a meal isn’t logged" onClick={() => nav.open('reminders')} />
      <RowButton title="Targets" detail="Maintain or Cut, protein per kg" onClick={() => nav.open('eating')} />
      <RowButton title="My meals" detail="Saved meals, usual meals, cooking a pot" onClick={() => nav.open('meals')} />
      <RowButton title="Food data" detail="Food database, scanned packs, sources" onClick={() => nav.open('foodData')} />
      <RowButton title="Data and backup" detail="Daily backup, send a copy, restore" onClick={() => nav.open('data')} />
      <Section label="More">
        <RowButton title="Phone tests" detail="Rest timer, barcode scanner, label reading" onClick={() => nav.open('phoneTests')} />
      </Section>
    </Screen>
  );
}
