接口 用户管理服务
  描述: 提供用户相关的业务操作和数据管理

  接口路径: /api/v1/users
  基础地址: https://api.example.com

  动作 创建用户
    方法: POST
    路径: /
    描述: 创建新用户账号

    输入:
      - name: string 必填 用户姓名，最大长度50字符
      - email: string 必填 用户邮箱，需符合邮箱格式
      - age: number 可选 用户年龄，范围18-120
      - role: string 可选 用户角色，默认为user (admin/user/guest)

    输出:
      - id: string 用户唯一标识ID
      - name: string 用户姓名
      - email: string 用户邮箱
      - role: string 用户角色
      - createdAt: datetime 账号创建时间

    步骤:
      1. 验证邮箱格式: 调用 utils.validateEmail(email)
         失败时: 返回 { error: "邮箱格式不正确", code: 400 }
      2. 检查用户是否已存在: 调用 GET /check?email={email}
         若 result.exists 为 true: 返回 { error: "用户已存在", code: 409 }
      3. 调用创建用户API: 调用 POST / 发送 { name, email, age, role }
         结果映射: 将返回的 userId 映射为 id
      4. 返回最终结果
  结束

  动作 获取用户详情
    方法: GET
    路径: /{userId}
    描述: 根据用户ID获取完整用户信息

    输入:
      - userId: string 必填 用户唯一标识ID

    输出:
      - id: string 用户ID
      - name: string 用户姓名
      - email: string 用户邮箱
      - age: number 用户年龄
      - role: string 用户角色
      - profile: object 用户个人资料
        - avatar: string 头像URL地址
        - bio: string 个人简介
        - location: string 所在地区
      - createdAt: datetime 账号创建时间
      - updatedAt: datetime 最后更新时间
  结束

  动作 更新用户信息
    方法: PUT
    路径: /{userId}
    描述: 更新指定用户的信息

    输入:
      - userId: string 必填 用户ID
      - name: string 可选 用户姓名
      - age: number 可选 用户年龄
      - profile: object 可选 用户资料
        - avatar: string 可选 头像URL
        - bio: string 可选 个人简介

    输出:
      - success: boolean 是否更新成功
      - message: string 操作结果说明
  结束

  动作 删除用户
    方法: DELETE
    路径: /{userId}
    描述: 删除指定用户账号

    输入:
      - userId: string 必填 要删除的用户ID

    输出:
      - success: boolean 是否删除成功
      - message: string 删除结果说明
  结束
结束
