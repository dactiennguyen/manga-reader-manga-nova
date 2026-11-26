import { useState } from 'react';
import { Linking } from 'react-native';
import { CircleIcon, DoneIcon, ReminderIcon, TimeIcon } from '../../ui/icons';

import { t } from '../../core/i18n';
import { useSettings } from '../../state/useSettings';
import { ListItem, Menu, SwitchRow, Text, snackbar } from '../../ui';
import { REMINDER_TIMES, syncReminder, timeLabel } from './reminder';

/**
 * The drawing reminder: a daily local notification with today's plan, plus one the day before each chapter
 * deadline, all set on the device with no server.
 */
export function ReminderRows() {
  const on = useSettings(s => s.reminderOn);
  const hour = useSettings(s => s.reminderHour);
  const [picking, setPicking] = useState(false);

  const apply = async (patch: { reminderOn?: boolean; reminderHour?: number }) => {
    useSettings.getState().set(patch);
    if (!(await syncReminder(true)) && useSettings.getState().reminderOn) {
      useSettings.getState().set({ reminderOn: false });
      snackbar({
        message: t('Notifications are off for Manganova. Allow them in the system settings, then try again.'),
        actionLabel: t('Open Settings'),
        onAction: () => Linking.openSettings().catch(() => undefined),
      });
    }
  };

  return (
    <>
      <SwitchRow
        icon={ReminderIcon}
        title={t('Daily drawing reminder')}
        subtitle={t("Today's plan each day, and a heads-up the day before a deadline")}
        value={on}
        onValueChange={value => apply({ reminderOn: value })}
      />
      {on && (
        <ListItem
          icon={TimeIcon}
          title={t('Reminder time')}
          right={<Text tone="muted">{timeLabel(hour)}</Text>}
          chevron
          onPress={() => setPicking(true)}
        />
      )}
      <Menu
        visible={picking}
        onClose={() => setPicking(false)}
        title={t('Reminder time')}
        items={REMINDER_TIMES.map(option => ({
          label: timeLabel(option),
          icon: option === hour ? DoneIcon : CircleIcon,
          onPress: () => apply({ reminderHour: option }),
        }))}
      />
    </>
  );
}
