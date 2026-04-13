import { createRouter, createWebHistory } from 'vue-router'
import Login from '../views/Login.vue'
import Home from '../views/Home.vue'

const routes = [
  {
    path: '/',
    name: 'Login',
    component: Login
  },
  {
    path: '/home',
    name: 'Home',
    component: Home
  }
]

// 创建路由实例并启用 HTML5 history 模式。
const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes
})

// 全局前置守卫：控制未登录访问主页、已登录回到登录页。
router.beforeEach((to, from, next) => {
  const role = localStorage.getItem('role')

  if (to.path === '/home' && !role) {
    next('/')
    return
  }

  if (to.path === '/' && role) {
    next('/home')
    return
  }

  next()
})

export default router
