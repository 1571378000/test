<script setup>
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  reactive,
  ref,
  watch,
} from "vue";
import { useRouter } from "vue-router";
import { Modal, message } from "ant-design-vue";
import * as echarts from "echarts";

const router = useRouter();
const role = ref(localStorage.getItem("role") || "user");

// 根据当前角色动态生成表格列，普通用户不显示 Action 列。
const columns = computed(() => {
  const baseColumns = [
    { title: "ID", dataIndex: "id", key: "id", width: 100 },
    { title: "Project", dataIndex: "project", key: "project" },
    { title: "Overtime", dataIndex: "overtime", key: "overtime", width: 120 },
    { title: "Hours", dataIndex: "hours", key: "hours", width: 100 },
    {
      title: "Created At",
      dataIndex: "created_at",
      key: "created_at",
      width: 180,
    },
  ];

  if (role.value === "admin") {
    baseColumns.push({ title: "Action", key: "action", width: 110 });
  }

  return baseColumns;
});

const tableData = ref([
  {
    id: "001",
    project: "Road Project A",
    overtime: true,
    hours: 3.5,
    created_at: "2024-04-10 10:30",
  },
  {
    id: "002",
    project: "Bridge Maintenance B",
    overtime: false,
    hours: 2,
    created_at: "2024-04-09 13:00",
  },
  {
    id: "003",
    project: "Pipeline Fix C",
    overtime: true,
    hours: 4.5,
    created_at: "2024-04-08 08:00",
  },
  {
    id: "004",
    project: "Bridge Maintenance B",
    overtime: true,
    hours: 3,
    created_at: "2024-04-07 16:45",
  },
  {
    id: "005",
    project: "Tunnel Cleaning D",
    overtime: false,
    hours: 8.1,
    created_at: "2024-04-03 11:43",
  },
]);

const chartRef = ref(null);
let chartInstance = null;
const addLoading = ref(false);

const addForm = reactive({
  project: "",
  overtime: false,
  hours: undefined,
});

// 聚合每个项目的总工时，作为图表输入数据源。
const aggregatedHours = computed(() => {
  const map = new Map();
  tableData.value.forEach((item) => {
    map.set(item.project, (map.get(item.project) || 0) + item.hours);
  });
  return Array.from(map.entries()).map(([project, hours]) => ({
    project,
    hours,
  }));
});

// 将最新聚合结果写入 ECharts，刷新柱状图展示。
const updateChart = () => {
  if (!chartInstance) return;

  chartInstance.setOption(
    {
      title: { text: "Project Hours Distribution", left: "center" },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      grid: {
        left: 24,
        right: 16,
        top: 70,
        bottom: 80,
        containLabel: true,
      },
      xAxis: {
        type: "category",
        data: aggregatedHours.value.map((item) => item.project),
        axisLabel: {
          rotate: 0,
          interval: 0,
          width: 90,
          overflow: "truncate",
          hideOverlap: true,
        },
      },
      yAxis: { type: "value", name: "Hours" },
      series: [
        {
          name: "Hours",
          type: "bar",
          data: aggregatedHours.value.map((item) =>
            Number(item.hours.toFixed(2)),
          ),
          itemStyle: { color: "#1677ff" },
        },
      ],
    },
    true,
  );
};

// 删除指定工单（仅管理员可操作），删除后依赖 watch 自动刷新图表。
const handleDelete = (id) => {
  if (role.value !== "admin") return;

  Modal.confirm({
    title: "确认删除",
    content: "删除后将同步更新表格和图表，是否继续？",
    onOk: () => {
      tableData.value = tableData.value.filter((item) => item.id !== id);
      message.success("删除成功，图表已更新");
    },
  });
};

// 清空新增工单表单，便于连续录入。
const resetAddForm = () => {
  addForm.project = "";
  addForm.overtime = false;
  addForm.hours = undefined;
};

// 计算下一个工单编号，格式固定为三位字符串（如 006）。
const getNextId = () => {
  const maxId = tableData.value.reduce(
    (max, item) => Math.max(max, Number(item.id)),
    0,
  );
  return String(maxId + 1).padStart(3, "0");
};

// 生成当前时间字符串，格式为 YYYY-MM-DD HH:mm。
const formatNow = () => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const hour = String(now.getHours()).padStart(2, "0");
  const minute = String(now.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day} ${hour}:${minute}`;
};

// 新增工单（仅管理员），包含必填与工时合法性校验。
const handleAddTicket = () => {
  if (role.value !== "admin") return;
  const normalizedHours = Number(addForm.hours);

  if (!addForm.project.trim()) {
    message.warning("请输入项目名称");
    return;
  }
  if (Number.isNaN(normalizedHours) || normalizedHours <= 0) {
    message.warning("工时必须为大于 0 的数字");
    return;
  }
  addLoading.value = true;

  tableData.value = [
    ...tableData.value,
    {
      id: getNextId(),
      project: addForm.project.trim(),
      overtime: addForm.overtime,
      hours: normalizedHours,
      created_at: formatNow(),
    },
  ];

  resetAddForm();
  addLoading.value = false;
  message.success("新增工单成功，图表已更新");
};

// 退出登录并清理本地角色信息，返回登录页。
const handleLogout = () => {
  localStorage.removeItem("role");
  router.push("/");
};

// 页面挂载后初始化图表实例并绑定窗口缩放。
onMounted(async () => {
  await nextTick();
  if (!chartRef.value) return;
  chartInstance = echarts.init(chartRef.value);
  updateChart();
  window.addEventListener("resize", chartInstance.resize);
});

// 监听工单数据变化，自动重算并刷新图表。
watch(
  tableData,
  () => {
    updateChart();
  },
  { deep: true },
);

// 页面销毁前移除监听并释放图表实例，避免内存泄漏。
onBeforeUnmount(() => {
  if (chartInstance) {
    window.removeEventListener("resize", chartInstance.resize);
    chartInstance.dispose();
    chartInstance = null;
  }
});
</script>

<template>
  <div class="home-container">
    <div class="header">
      <h1>工单管理与图表展示</h1>
      <div class="user-info">
        <span class="role-badge">Role: {{ role }}</span>
        <a-button type="link" @click="handleLogout">退出登录</a-button>
      </div>
    </div>

    <div class="content">
      <a-card title="Tasks" class="table-card">
        <div v-if="role === 'admin'" class="add-form-wrap">
          <a-form
            :model="addForm"
            layout="inline"
            @submit.prevent="handleAddTicket"
          >
            <a-form-item>
              <a-input
                v-model:value="addForm.project"
                placeholder="Project"
                class="form-item-project"
              />
            </a-form-item>
            <a-form-item>
              <a-select
                v-model:value="addForm.overtime"
                class="form-item-overtime"
                :options="[
                  { label: 'Overtime: Yes', value: true },
                  { label: 'Overtime: No', value: false },
                ]"
              />
            </a-form-item>
            <a-form-item>
              <a-input-number
                v-model:value="addForm.hours"
                :min="0.1"
                :step="0.1"
                placeholder="Hours"
                class="form-item-hours"
              />
            </a-form-item>
            <a-form-item>
              <a-button
                type="primary"
                html-type="button"
                :loading="addLoading"
                @click="handleAddTicket"
              >
                Add Ticket
              </a-button>
            </a-form-item>
          </a-form>
        </div>

        <a-table
          :columns="columns"
          :data-source="tableData"
          :pagination="false"
          row-key="id"
          :scroll="{ x: 760 }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === 'overtime'">
              {{ record.overtime ? "Yes" : "No" }}
            </template>
            <template v-else-if="column.key === 'action'">
              <a-button
                v-if="role === 'admin'"
                danger
                type="link"
                @click="handleDelete(record.id)"
              >
                Delete
              </a-button>
            </template>
          </template>
        </a-table>
      </a-card>

      <a-card title="Project Hours Distribution" class="chart-card">
        <div ref="chartRef" class="chart"></div>
      </a-card>
    </div>
  </div>
</template>

<style scoped>
.home-container {
  min-height: 100vh;
  background: #f5f7fb;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 24px;
  background: #fff;
  border-bottom: 1px solid #f0f0f0;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.role-badge {
  font-size: 14px;
  color: #1677ff;
  background: #e6f4ff;
  padding: 4px 10px;
  border-radius: 12px;
}

.content {
  padding: 20px 24px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 38%);
  gap: 20px;
  align-items: flex-start;
  box-sizing: border-box;
  width: 100%;
  overflow-x: hidden;
}

.table-card {
  width: 100%;
  min-width: 0;
}

.add-form-wrap {
  margin-bottom: 16px;
}

.form-item-project {
  width: 200px;
}

.form-item-overtime {
  width: 160px;
}

.form-item-hours {
  width: 130px;
}

.chart-card {
  width: 100%;
  min-width: 0;
}

.chart {
  width: 100%;
  height: 360px;
}

@media (max-width: 1100px) {
  .content {
    grid-template-columns: 1fr;
  }

  .chart-card {
    width: 100%;
  }
}
</style>
