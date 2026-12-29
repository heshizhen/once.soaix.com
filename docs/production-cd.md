# once.soaix.com 生产发布

生产服务器使用已有的 Docker Compose 栈。master 的 push 通过集成验收和原生 ARM64 构建后，Production CI 的 deploy 作业通过 production 环境连接服务器。审核分支仅执行 CI。可在 GitHub 的 production 环境配置发布审批。

## 首次接入

1. 确认运行中的 once-web 使用仓库的 docker-compose.yml，挂载路径、.env 和 MySQL 公钥完整。发布仅重建 once-web。服务器需要 ARM64、Bash、Git、Docker Compose v2、curl、jq、flock 和足够的构建空间。
2. 由管理员把本仓库 scripts/production-command 安装为 root 所有、0755 的 /usr/local/sbin/once-production-command。在 root 所有、0644 的 /etc/once-deploy.conf 中设置 `APP_DIR='/实际部署目录'`。该目录必须是现有 Compose 项目目录，其 Git origin 必须指向 heshizhen/once.soaix.com。部署账号需要读仓库、写 Git 元数据、创建锁文件和运行 Docker 的权限。
3. 为专用部署公钥设置 authorized_keys 选项 `restrict,command="/usr/local/sbin/once-production-command"`。同一把公钥只保留这一条受限记录。production 环境可使用已有的 SSH_HOST、SSH_USER、SSH_PRIVATE_KEY、SSH_FINGERPRINT。指纹取自服务器 Ed25519 主机公钥。
4. 先用部署密钥执行 probe，预期为 SOAIX_ONCE_DEPLOY_READY。首次发布前确认数据库备份可恢复。生产 Compose 配置和数据库结构变更需要单独安排。

## 验收与回退

服务器锁定部署目录，核对 master 的当前提交，然后从该提交的 Git 归档构建 ARM64 镜像。启用新版前记录运行中容器的镜像 ID 并保留本地回退标签。发布检查容器镜像 ID 和本机 /api/stats 的 JSON 响应。切换或检查失败时，脚本重新启用旧镜像并复查健康状态，CI 保留失败结果。若日志出现 ROLLBACK FAILED，检查 once-web 和 once-mysql 的状态及日志。镜像回退不恢复数据库或持久文件。主机断电或进程被强制杀死需要人工检查。
