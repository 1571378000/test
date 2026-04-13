<script setup>
import { reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { message } from "ant-design-vue";

const router = useRouter();
const loading = ref(false);

const formData = reactive({
  username: "",
  password: "",
});

const rules = {
  username: [{ required: true, message: "请输入用户名", trigger: "blur" }],
  password: [{ required: true, message: "请输入密码", trigger: "blur" }],
};

// 模拟登录：根据用户名写入角色并跳转主页。
const handleSubmit = () => {
  loading.value = true;
  const role = formData.username === "admin" ? "admin" : "user";
  localStorage.setItem("role", role);
  message.success(`登录成功，当前角色：${role}`);
  router.push("/home");
  loading.value = false;
};
</script>

<template>
  <div class="login-container">
    <a-card class="login-card" title="工单管理系统">
      <a-form :model="formData" :rules="rules" layout="vertical" @finish="handleSubmit">
        <a-form-item label="Username" name="username">
          <a-input v-model:value="formData.username" placeholder="请输入用户名（admin 为管理员）" />
        </a-form-item>

        <a-form-item label="Password" name="password">
          <a-input-password v-model:value="formData.password" placeholder="请输入密码" />
        </a-form-item>

        <a-form-item>
          <a-button type="primary" html-type="submit" :loading="loading" block>登录</a-button>
        </a-form-item>
      </a-form>
    </a-card>
  </div>
</template>

<style scoped>
.login-container {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f0f2f5;
}

.login-card {
  width: 420px;
}
</style>
