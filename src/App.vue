<script setup>
import PageFrame from './components/common/PageFrame.vue'
import PageHeader from './components/common/PageHeader.vue'
</script>

<template>
  <RouterView v-slot="{ Component, route }">
    <component :is="Component" v-if="Component" />
    <PageFrame v-else-if="route.path !== '/'" kind="workspace">
      <PageHeader title="找不到页面" />
      <el-empty description="链接可能已更改，请从项目列表重新进入。">
        <el-button type="primary" @click="$router.push('/project')">返回项目列表</el-button>
      </el-empty>
    </PageFrame>
  </RouterView>
</template>
