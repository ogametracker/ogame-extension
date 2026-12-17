<template>
    <Notification type="info" :title="title" @remove="emit('remove')" :timeout="10000">
        <template #message>
            <div v-text="message" />

            <template v-if="hasRewards">
                <hr />
                <div class="text-grid">
                    <template v-for="resource in ResourceTypes" :key="resource">
                        <template v-if="notification.resources[resource] > 0">
                            <span v-text="translate(t => t.extension.resources[resource])" />
                            <span v-text="formatNumber(notification.resources[resource])" />
                        </template>
                    </template>

                    <template v-if="notification.ships > 0">
                        <span v-text="translate(t => t.extension.notifications.anomalyRewardTracking.ships)" />
                        <span v-text="formatNumber(notification.ships)" />
                    </template>
                </div>
            </template>
        </template>
    </Notification>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { AnomalyRewardTrackingNotificationMessageData } from '@ogame-tracker/shared/messages/notifications';
import { ResourceTypes } from '@ogame-tracker/shared/models/ogame/resources/ResourceType';
import Notification from '../Notification.vue';
import { formatNumber, translate } from '../../i18n';

const { notification } = defineProps<{ notification: AnomalyRewardTrackingNotificationMessageData }>();
const emit = defineEmits<{ remove: [] }>();

const title = computed(() =>
    translate(t => t.extension.notifications.anomalyRewardTracking.title(formatNumber(notification.count))),
);

const message = computed(() =>
    translate(t => t.extension.notifications.anomalyRewardTracking.message(formatNumber(notification.count))),
);

const hasRewards = computed(
    () => ResourceTypes.some(resource => notification.resources[resource] > 0) || notification.ships > 0,
);
</script>
<style lang="scss" scoped>
.text-grid {
    display: grid;
    grid-template-columns: auto 1fr;
    row-gap: 4px;
    column-gap: 8px;
    align-items: center;
}
</style>
