import { NOTIFICATION_CHANNEL, type NotificationChannel } from '@easyesg/contracts';

/** S-27's grid's two columns, in the order they are drawn — which its head and each of its rows must agree on. */
export const NOTICE_CHANNELS: readonly NotificationChannel[] = [NOTIFICATION_CHANNEL.IN_APP, NOTIFICATION_CHANNEL.EMAIL];
