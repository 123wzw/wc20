# 用户管理服务 API 接口文档

> 本文档由 DSL 编译器自动生成，请勿手动修改。

---

## 1. 接口概览

**描述**: 提供用户相关的业务操作和数据管理

### 1.1 基础信息

| 项 | 值 |
| --- | --- |
| 基础地址 | `https://api.example.com` |
| 接口路径 | `/api/v1/users` |
| 接口数量 | 4 |

### 1.2 接口列表

| 序号 | 接口名称 | HTTP方法 | 路径 | 描述 |
| --- | --- | --- | --- | --- |
| 1 | [创建用户](#创建用户) | `POST` | `/` | 创建新用户账号 |
| 2 | [获取用户详情](#获取用户详情) | `GET` | `/{userId}` | 根据用户ID获取完整用户信息 |
| 3 | [更新用户信息](#更新用户信息) | `PUT` | `/{userId}` | 更新指定用户的信息 |
| 4 | [删除用户](#删除用户) | `DELETE` | `/{userId}` | 删除指定用户账号 |

---

## 目录

- [1. 接口概览](#1-接口概览)
  - [1.1 基础信息](#11-基础信息)
  - [1.2 接口列表](#12-接口列表)
- [2. 接口详情](#2-接口详情)
  - [2.1 创建用户](#创建用户)
  - [2.2 获取用户详情](#获取用户详情)
  - [2.3 更新用户信息](#更新用户信息)
  - [2.4 删除用户](#删除用户)
- [3. 数据模型](#3-数据模型)
- [4. 附录](#4-附录)

---

## 2. 接口详情

### 2.1 创建用户 <a id="创建用户"></a>

**HTTP 方法**: `POST`

**请求路径**: `/`

**描述**: 创建新用户账号

#### 请求参数

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `name` | `string` | 是 | 用户姓名，最大长度50字符 |
| `email` | `string` | 是 | 用户邮箱，需符合邮箱格式 |
| `age` | `number` | 否 | 用户年龄，范围18-120 |
| `role` | `string` | 否 | 用户角色，默认为user ( admin/user/guest ) |

#### 响应参数

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | 否 | 用户唯一标识ID |
| `name` | `string` | 否 | 用户姓名 |
| `email` | `string` | 否 | 用户邮箱 |
| `role` | `string` | 否 | 用户角色 |
| `createdAt` | `datetime` | 否 | 账号创建时间 |

#### 业务流程

```
1. 验证邮箱格式
   → 调用 utils.validateEmail
   → 失败处理
2. 检查用户是否已存在
   → 调用 GET /check?email={email}
   → 若 result.exists = true
3. 
   → 调用 创建用户API:调用POST/
   → 映射 userId → id
4. 
   → 返回结果
```

#### 请求示例

```bash
curl -X POST \
  "https://api.example.com/api/v1/users/" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
  -d '{
      "name": "张三",
      "email": "zhangsan@example.com",
      "age": 25,
      "role": "user"
    }'
```

#### 响应示例

```json
{
  "id": "12345678-1234-5678-1234-567812345678",
  "name": "张三",
  "email": "zhangsan@example.com",
  "role": "user",
  "createdAt": "2026-06-20T17:29:39.223Z"
}
```

---

### 2.2 获取用户详情 <a id="获取用户详情"></a>

**HTTP 方法**: `GET`

**请求路径**: `/{userId}`

**描述**: 根据用户ID获取完整用户信息

#### 请求参数

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `userId` | `string` | 是 | 用户唯一标识ID |

#### 响应参数

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | 否 | 用户ID |
| `name` | `string` | 否 | 用户姓名 |
| `email` | `string` | 否 | 用户邮箱 |
| `age` | `number` | 否 | 用户年龄 |
| `role` | `string` | 否 | 用户角色 |
| `profile` | `object` | 否 | 用户个人资料 |

> **`profile` 子字段:**

  | 参数名 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | `avatar` | `string` | 否 | 头像URL地址 |
  | `bio` | `string` | 否 | 个人简介 |
  | `location` | `string` | 否 | 所在地区 |

| `createdAt` | `datetime` | 否 | 账号创建时间 |
| `updatedAt` | `datetime` | 否 | 最后更新时间 |

#### 请求示例

```bash
curl -X GET \
  "https://api.example.com/api/v1/users/"user_001"" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

#### 响应示例

```json
{
  "id": "12345678-1234-5678-1234-567812345678",
  "name": "张三",
  "email": "zhangsan@example.com",
  "age": 25,
  "role": "user",
  "profile": {
    "avatar": "https://example.com/avatar.jpg",
    "bio": "这是个人简介",
    "location": "北京市"
  },
  "createdAt": "2026-06-20T17:29:39.226Z",
  "updatedAt": "2026-06-20T17:29:39.226Z"
}
```

---

### 2.3 更新用户信息 <a id="更新用户信息"></a>

**HTTP 方法**: `PUT`

**请求路径**: `/{userId}`

**描述**: 更新指定用户的信息

#### 请求参数

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `userId` | `string` | 是 | 用户ID |
| `name` | `string` | 否 | 用户姓名 |
| `age` | `number` | 否 | 用户年龄 |
| `profile` | `object` | 否 | 用户资料 |

> **`profile` 子字段:**

  | 参数名 | 类型 | 必填 | 说明 |
  | --- | --- | --- | --- |
  | `avatar` | `string` | 否 | 头像URL |
  | `bio` | `string` | 否 | 个人简介 |


#### 响应参数

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `success` | `boolean` | 否 | 是否更新成功 |
| `message` | `string` | 否 | 操作结果说明 |

#### 请求示例

```bash
curl -X PUT \
  "https://api.example.com/api/v1/users/"user_001"" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
  -d '{
      "name": "张三",
      "age": 25,
      "profile": {
        "avatar": "https://example.com/avatar.jpg",
        "bio": "这是个人简介"
      }
    }'
```

#### 响应示例

```json
{
  "success": true,
  "message": "操作成功"
}
```

---

### 2.4 删除用户 <a id="删除用户"></a>

**HTTP 方法**: `DELETE`

**请求路径**: `/{userId}`

**描述**: 删除指定用户账号

#### 请求参数

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `userId` | `string` | 是 | 要删除的用户ID |

#### 响应参数

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `success` | `boolean` | 否 | 是否删除成功 |
| `message` | `string` | 否 | 删除结果说明 |

#### 请求示例

```bash
curl -X DELETE \
  "https://api.example.com/api/v1/users/"user_001"" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

#### 响应示例

```json
{
  "success": true,
  "message": "操作成功"
}
```

---

## 3. 数据模型

### ProfileModel

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `avatar` | `string` | 否 | 头像URL地址 |
| `bio` | `string` | 否 | 个人简介 |
| `location` | `string` | 否 | 所在地区 |

## 4. 附录

### 4.1 错误码说明

| HTTP状态码 | 业务码 | 说明 |
| --- | --- | --- |
| 200 | 0 | 请求成功 |
| 400 | 40000 | 请求参数错误 |
| 401 | 40100 | 未授权 |
| 403 | 40300 | 禁止访问 |
| 404 | 40400 | 资源不存在 |
| 409 | 40900 | 资源冲突 |
| 500 | 50000 | 服务器内部错误 |

### 4.2 通用响应结构

```json
{
  "code": 0,
  "message": "success",
  "data": {}
}
```

---

*文档生成时间: 2026/6/21 01:29:39*

