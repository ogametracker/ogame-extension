<template>
    <div class="tile" :title="title">
        <span class="tile-label" v-text="label" />
        <span v-if="value != null" class="tile-value" :style="{ color }" v-text="value" />
        <slot name="input" />
        <span class="tile-details"><slot /></span>
    </div>
</template>

<script setup lang="ts">
defineProps({
    label: { required: true, type: String },
    value: { required: false, type: String, default: undefined },
    color: { required: false, type: String, default: undefined },
    title: { required: false, type: String, default: undefined },
});
</script>

<style lang="scss" scoped>
.tile {
    display: flex;
    flex-direction: column;
    row-gap: 4px;
    padding: 10px 12px;
    border: 1px solid rgba(var(--color), 0.5);
    border-radius: 4px;
    background: rgba(var(--color), 0.1);

    &-label {
        opacity: 0.8;
    }

    &-value {
        font-size: 1.4rem;
        font-weight: bold;
    }

    &-details {
        display: flex;
        flex-direction: column;
        font-size: 0.85em;
        opacity: 0.8;
    }
}
</style>
