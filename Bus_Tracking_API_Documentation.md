# Bus Tracking — API theo module

**Bản thiết kế · 27/10/2026.** Mỗi API có params, JSON req/res mẫu và notice. Schema đầy đủ xem [OpenAPI](Bus_Tracking_OpenAPI_3.0.yaml).

## Mục lục

- [Quy ước và lỗi](#common)
- [IdentityAccess — Danh tính và phân quyền](#module-identityaccess)
- [TransitNetwork — Tuyến và trạm](#module-transitnetwork)
- [Scheduling — Lịch chạy](#module-scheduling)
- [FleetWorkforce — Xe và tài xế](#module-fleetworkforce)
- [Operations — Vận hành chuyến](#module-operations)
- [TrackingETA — GPS và ETA](#module-trackingeta)
- [PassengerExperience — Yêu thích và thông báo](#module-passengerexperience)
- [AlertsReporting — Cảnh báo và báo cáo](#module-alertsreporting)
- [SignalR](#signalr)

<a id="common"></a>

## Quy ước và lỗi

- JSON camelCase, thời điểm UTC. Ví dụ ID phải thay bằng dữ liệu thực tế; PATCH chỉ gửi trường cần đổi.
- Auth dùng cookie session. Request thay đổi dữ liệu gửi header `X-CSRF-TOKEN: <token>` (tên đề xuất); các header riêng ghi tại API.
- Params được tách thành `path` (thay vào URL) và `query` (sau dấu `?`). Ví dụ `path {"routeId":1}`, `query {"serviceDate":"2026-10-27"}` → `/api/v1/routes/1/timetable?serviceDate=2026-10-27`.
- Phân trang: `page ≥ 1`, `pageSize 1–100`. `Req` là body gửi lên, `Res` là body trả về; GET không gửi JSON body. Ví dụ chỉ minh họa một trường hợp thành công.
- Lỗi dùng `application/problem+json`, ví dụ HTTP 409:

```json
{"status":409,"code":"ASSIGNMENT_CONFLICT","detail":"Tài xế đã được phân công"}
```

`status`, `code`, `detail` bắt buộc; `errors` tùy chọn cho lỗi theo trường. Mã thường gặp: 400 sai request, 401 chưa đăng nhập, 403 không đủ quyền, 404 không tìm thấy, 409 xung đột, 422 sai nghiệp vụ, 429 quá nhiều request.

<a id="module-identityaccess"></a>

## IdentityAccess — Danh tính và phân quyền

- [GET /auth/google/start](#getauthgooglestart)
- [GET /auth/google/callback](#getauthgooglecallback)
- [POST /auth/logout](#postauthlogout)
- [GET /auth/csrf](#getauthcsrf)
- [GET /api/v1/me](#getapiv1me)
- [PATCH /api/v1/me](#patchapiv1me)
- [GET /api/v1/admin/users](#getapiv1adminusers)
- [GET /api/v1/admin/users/{userId}](#getapiv1adminusersuserid)
- [PATCH /api/v1/admin/users/{userId}/status](#patchapiv1adminusersuseridstatus)
- [PUT /api/v1/admin/users/{userId}/roles](#putapiv1adminusersuseridroles)
- [GET /api/v1/admin/roles](#getapiv1adminroles)
- [PUT /api/v1/admin/roles/{roleId}/permissions](#putapiv1adminrolesroleidpermissions)

<a id="getauthgooglestart"></a>

### GET `/auth/google/start`

**Params:** query `{"returnUrl":"/app"}`

**Req:** Không có body.

**Res 302:** Redirect qua header `Location`; không có JSON body.

**Notice:** Quyền: `Public`. Mở bằng trình duyệt; returnUrl phải nằm trong allowlist.

<a id="getauthgooglecallback"></a>

### GET `/auth/google/callback`

**Params:** Không.

**Req:** Không có body.

**Res 302:** Redirect qua header `Location`; không có JSON body.

**Notice:** Quyền: `Public`. Backend tự xử lý OIDC; frontend không gọi trực tiếp. API đề xuất.

<a id="postauthlogout"></a>

### POST `/auth/logout`

**Params:** Không.

**Req:** Không có body.

**Res 204:** Không có body.

**Notice:** Quyền: `Authenticated`. Hủy session và xóa cookie. API đề xuất.

<a id="getauthcsrf"></a>

### GET `/auth/csrf`

**Params:** Không.

**Req:** Không có body.

**Res 200**

```json
{"token":"csrf-token-value"}
```

**Notice:** Quyền: `Authenticated`. Cách lấy token và tên header CSRF còn cần chốt. API đề xuất.

<a id="getapiv1me"></a>

### GET `/api/v1/me`

**Params:** Không.

**Req:** Không có body.

**Res 200**

```json
{
  "id": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Nguyen Van A",
  "email": "passenger@example.test", "emailVerified": true, "avatarUrl": null, "status": "Active",
  "roles": ["Passenger"], "permissions": ["transit.read.public","favorites.manage.own"],
  "preferredLanguage": "vi", "notificationsEnabled": true
}
```

**Notice:** Quyền: `Authenticated`.

<a id="patchapiv1me"></a>

### PATCH `/api/v1/me`

**Params:** Không.

**Req**

```json
{"displayName":"Nguyen Van A"}
```

**Res 200**

```json
{
  "id": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Nguyen Van A",
  "email": "passenger@example.test", "emailVerified": true, "avatarUrl": null, "status": "Active",
  "roles": ["Passenger"], "permissions": ["transit.read.public","favorites.manage.own"],
  "preferredLanguage": "vi", "notificationsEnabled": true
}
```

**Notice:** Quyền: `Authenticated/own`. Chỉ sửa hồ sơ của mình; permission Passenger còn cần chốt. Chỉ gửi trường cần đổi. API đề xuất.

<a id="getapiv1adminusers"></a>

### GET `/api/v1/admin/users`

**Params:** query `{"q":"01","status":"Active","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Nguyen Van A",
      "email": "passenger@example.test", "emailVerified": true, "avatarUrl": null, "status": "Active",
      "roles": ["Passenger"], "permissions": ["transit.read.public","favorites.manage.own"],
      "preferredLanguage": "vi", "notificationsEnabled": true
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `users.roles.manage`. API đề xuất.

<a id="getapiv1adminusersuserid"></a>

### GET `/api/v1/admin/users/{userId}`

**Params:** path `{"userId":"96f2b5ab-58ef-473e-a86d-61ba24d9b811"}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Nguyen Van A",
  "email": "passenger@example.test", "emailVerified": true, "avatarUrl": null, "status": "Active",
  "roles": ["Passenger"], "permissions": ["transit.read.public","favorites.manage.own"],
  "preferredLanguage": "vi", "notificationsEnabled": true
}
```

**Notice:** Quyền: `users.roles.manage`. API đề xuất.

<a id="patchapiv1adminusersuseridstatus"></a>

### PATCH `/api/v1/admin/users/{userId}/status`

**Params:** path `{"userId":"96f2b5ab-58ef-473e-a86d-61ba24d9b811"}`

**Req**

```json
{"status":"Disabled","reason":"Account suspended pending review"}
```

**Res 200**

```json
{
  "id": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Nguyen Van A",
  "email": "passenger@example.test", "emailVerified": true, "avatarUrl": null, "status": "Disabled",
  "roles": ["Passenger"], "permissions": ["transit.read.public","favorites.manage.own"],
  "preferredLanguage": "vi", "notificationsEnabled": true
}
```

**Notice:** Quyền: `users.roles.manage`. Tài khoản Disabled bị chặn thao tác nhạy cảm; ghi audit. Chỉ gửi trường cần đổi. API đề xuất.

<a id="putapiv1adminusersuseridroles"></a>

### PUT `/api/v1/admin/users/{userId}/roles`

**Params:** path `{"userId":"96f2b5ab-58ef-473e-a86d-61ba24d9b811"}`

**Req**

```json
{"roleIds":["role-driver"]}
```

**Res 200**

```json
{
  "id": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Nguyen Van A",
  "email": "passenger@example.test", "emailVerified": true, "avatarUrl": null, "status": "Active",
  "roles": ["Driver"],
  "permissions": ["transit.read.public","trip.read.assigned","trip.execute.assigned","location.publish.assigned"],
  "preferredLanguage": "vi", "notificationsEnabled": true
}
```

**Notice:** Quyền: `users.roles.manage`. Chỉ Super Admin; giữ ít nhất một Super Admin hoạt động; ghi audit. API đề xuất.

<a id="getapiv1adminroles"></a>

### GET `/api/v1/admin/roles`

**Params:** Không.

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": "role-admin", "name": "Admin", "description": "Transit system administrator",
      "permissions": ["network.manage","schedule.manage"]
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `users.roles.manage`. API đề xuất.

<a id="putapiv1adminrolesroleidpermissions"></a>

### PUT `/api/v1/admin/roles/{roleId}/permissions`

**Params:** path `{"roleId":"role-driver"}`

**Req**

```json
{"permissionCodes":["network.manage","schedule.manage"]}
```

**Res 200**

```json
{
  "id": "role-driver", "name": "Admin", "description": "Transit system administrator",
  "permissions": ["network.manage","schedule.manage"]
}
```

**Notice:** Quyền: `users.roles.manage`. Chỉ Super Admin; giữ ít nhất một Super Admin hoạt động; ghi audit. API đề xuất.

<a id="module-transitnetwork"></a>

## TransitNetwork — Tuyến và trạm

- [GET /api/v1/routes](#getapiv1routes)
- [GET /api/v1/routes/{routeId}](#getapiv1routesrouteid)
- [GET /api/v1/stops](#getapiv1stops)
- [GET /api/v1/stops/{stopId}](#getapiv1stopsstopid)
- [GET /api/v1/admin/routes](#getapiv1adminroutes)
- [POST /api/v1/admin/routes](#postapiv1adminroutes)
- [GET /api/v1/admin/routes/{id}](#getapiv1adminroutesid)
- [PATCH /api/v1/admin/routes/{id}](#patchapiv1adminroutesid)
- [GET /api/v1/admin/stops](#getapiv1adminstops)
- [POST /api/v1/admin/stops](#postapiv1adminstops)
- [GET /api/v1/admin/stops/{id}](#getapiv1adminstopsid)
- [PATCH /api/v1/admin/stops/{id}](#patchapiv1adminstopsid)
- [GET /api/v1/admin/patterns](#getapiv1adminpatterns)
- [POST /api/v1/admin/patterns](#postapiv1adminpatterns)
- [GET /api/v1/admin/patterns/{id}](#getapiv1adminpatternsid)
- [PATCH /api/v1/admin/patterns/{id}](#patchapiv1adminpatternsid)
- [PUT /api/v1/admin/patterns/{id}/stops](#putapiv1adminpatternsidstops)
- [POST /api/v1/admin/routes/{id}/publish](#postapiv1adminroutesidpublish)
- [POST /api/v1/admin/patterns/{id}/publish](#postapiv1adminpatternsidpublish)

<a id="getapiv1routes"></a>

### GET `/api/v1/routes`

**Params:** query `{"q":"01","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [{"id":1,"code":"01","name":"Ben Thanh - Cho Lon","color":"#2C7BE5","status":"Published"}],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `Public`. Chỉ trả dữ liệu tuyến đã công bố.

<a id="getapiv1routesrouteid"></a>

### GET `/api/v1/routes/{routeId}`

**Params:** path `{"routeId":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "code": "01", "name": "Ben Thanh - Cho Lon", "description": null, "color": "#2C7BE5",
  "status": "Published",
  "patterns": [
    {
      "id": 11, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon",
      "direction": "Outbound", "version": 1, "status": "Published",
      "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
      "stops": [
        {
          "stopId": 101, "sequence": 1, "distanceMeters": 0,
          "stop": {
            "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
            "longitude": 106.6981, "isAccessible": true, "status": "Active"
          }
        }
      ]
    }
  ],
  "activeAlerts": [
    {
      "id": 701, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
      "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
      "routeId": null, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
    }
  ]
}
```

**Notice:** Quyền: `Public`. Chỉ trả dữ liệu tuyến đã công bố.

<a id="getapiv1stops"></a>

### GET `/api/v1/stops`

**Params:** query `{"q":"01","lat":10.77,"lon":106.7,"radiusMeters":1500,"page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
      "longitude": 106.6981, "isAccessible": true, "status": "Active"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `Public`. Tìm gần vị trí phải gửi cả lat và lon.

<a id="getapiv1stopsstopid"></a>

### GET `/api/v1/stops/{stopId}`

**Params:** path `{"stopId":101}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
  "longitude": 106.6981, "isAccessible": true, "status": "Active"
}
```

**Notice:** Quyền: `Public`. API đề xuất.

<a id="getapiv1adminroutes"></a>

### GET `/api/v1/admin/routes`

**Params:** query `{"q":"01","status":"Published","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [{"id":1,"code":"01","name":"Ben Thanh - Cho Lon","color":"#2C7BE5","status":"Published"}],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `network.manage`.

<a id="postapiv1adminroutes"></a>

### POST `/api/v1/admin/routes`

**Params:** Không.

**Req**

```json
{"code":"01","name":"Ben Thanh - Cho Lon","description":"Public bus route","color":"#2C7BE5"}
```

**Res 201**

```json
{
  "id": 1, "code": "01", "name": "Ben Thanh - Cho Lon", "description": "Public bus route", "color": "#2C7BE5",
  "status": "Published",
  "patterns": [
    {
      "id": 11, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon",
      "direction": "Outbound", "version": 1, "status": "Published",
      "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
      "stops": [
        {
          "stopId": 101, "sequence": 1, "distanceMeters": 0,
          "stop": {
            "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
            "longitude": 106.6981, "isAccessible": true, "status": "Active"
          }
        }
      ]
    }
  ],
  "activeAlerts": [
    {
      "id": 701, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
      "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
      "routeId": null, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
    }
  ]
}
```

**Notice:** Quyền: `network.manage`.

<a id="getapiv1adminroutesid"></a>

### GET `/api/v1/admin/routes/{id}`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "code": "01", "name": "Ben Thanh - Cho Lon", "description": null, "color": "#2C7BE5",
  "status": "Published",
  "patterns": [
    {
      "id": 11, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon",
      "direction": "Outbound", "version": 1, "status": "Published",
      "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
      "stops": [
        {
          "stopId": 101, "sequence": 1, "distanceMeters": 0,
          "stop": {
            "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
            "longitude": 106.6981, "isAccessible": true, "status": "Active"
          }
        }
      ]
    }
  ],
  "activeAlerts": [
    {
      "id": 701, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
      "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
      "routeId": null, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
    }
  ]
}
```

**Notice:** Quyền: `network.manage`. API đề xuất.

<a id="patchapiv1adminroutesid"></a>

### PATCH `/api/v1/admin/routes/{id}`

**Params:** path `{"id":1}`

**Req**

```json
{"name":"Ben Thanh - Cho Lon"}
```

**Res 200**

```json
{
  "id": 1, "code": "01", "name": "Ben Thanh - Cho Lon", "description": null, "color": "#2C7BE5",
  "status": "Published",
  "patterns": [
    {
      "id": 11, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon",
      "direction": "Outbound", "version": 1, "status": "Published",
      "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
      "stops": [
        {
          "stopId": 101, "sequence": 1, "distanceMeters": 0,
          "stop": {
            "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
            "longitude": 106.6981, "isAccessible": true, "status": "Active"
          }
        }
      ]
    }
  ],
  "activeAlerts": [
    {
      "id": 701, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
      "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
      "routeId": null, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
    }
  ]
}
```

**Notice:** Quyền: `network.manage`. Chỉ gửi trường cần đổi.

<a id="getapiv1adminstops"></a>

### GET `/api/v1/admin/stops`

**Params:** query `{"q":"01","status":"Active","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
      "longitude": 106.6981, "isAccessible": true, "status": "Active"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `network.manage`.

<a id="postapiv1adminstops"></a>

### POST `/api/v1/admin/stops`

**Params:** Không.

**Req**

```json
{
  "code": "BEN-THANH", "name": "Ben Thanh Station", "address": "District 1, Ho Chi Minh City",
  "latitude": 10.7724, "longitude": 106.6981, "isAccessible": true, "status": "Active"
}
```

**Res 201**

```json
{
  "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": "District 1, Ho Chi Minh City",
  "latitude": 10.7724, "longitude": 106.6981, "isAccessible": true, "status": "Active"
}
```

**Notice:** Quyền: `network.manage`.

<a id="getapiv1adminstopsid"></a>

### GET `/api/v1/admin/stops/{id}`

**Params:** path `{"id":101}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
  "longitude": 106.6981, "isAccessible": true, "status": "Active"
}
```

**Notice:** Quyền: `network.manage`. API đề xuất.

<a id="patchapiv1adminstopsid"></a>

### PATCH `/api/v1/admin/stops/{id}`

**Params:** path `{"id":101}`

**Req**

```json
{"name":"Ben Thanh Station"}
```

**Res 200**

```json
{
  "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
  "longitude": 106.6981, "isAccessible": true, "status": "Active"
}
```

**Notice:** Quyền: `network.manage`. Chỉ gửi trường cần đổi.

<a id="getapiv1adminpatterns"></a>

### GET `/api/v1/admin/patterns`

**Params:** query `{"q":"01","status":"Published","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 11, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon",
      "direction": "Outbound", "version": 1, "status": "Published",
      "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
      "stops": [
        {
          "stopId": 101, "sequence": 1, "distanceMeters": 0,
          "stop": {
            "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
            "longitude": 106.6981, "isAccessible": true, "status": "Active"
          }
        }
      ]
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `network.manage`.

<a id="postapiv1adminpatterns"></a>

### POST `/api/v1/admin/patterns`

**Params:** Không.

**Req**

```json
{
  "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon", "direction": "Outbound",
  "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]}
}
```

**Res 201**

```json
{
  "id": 11, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon", "direction": "Outbound",
  "version": 1, "status": "Published",
  "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
  "stops": [
    {
      "stopId": 101, "sequence": 1, "distanceMeters": 0,
      "stop": {
        "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
        "longitude": 106.6981, "isAccessible": true, "status": "Active"
      }
    }
  ]
}
```

**Notice:** Quyền: `network.manage`.

<a id="getapiv1adminpatternsid"></a>

### GET `/api/v1/admin/patterns/{id}`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon", "direction": "Outbound",
  "version": 1, "status": "Published",
  "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
  "stops": [
    {
      "stopId": 101, "sequence": 1, "distanceMeters": 0,
      "stop": {
        "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
        "longitude": 106.6981, "isAccessible": true, "status": "Active"
      }
    }
  ]
}
```

**Notice:** Quyền: `network.manage`. API đề xuất.

<a id="patchapiv1adminpatternsid"></a>

### PATCH `/api/v1/admin/patterns/{id}`

**Params:** path `{"id":1}`

**Req**

```json
{"name":"Ben Thanh to Cho Lon"}
```

**Res 200**

```json
{
  "id": 1, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon", "direction": "Outbound",
  "version": 1, "status": "Published",
  "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
  "stops": [
    {
      "stopId": 101, "sequence": 1, "distanceMeters": 0,
      "stop": {
        "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
        "longitude": 106.6981, "isAccessible": true, "status": "Active"
      }
    }
  ]
}
```

**Notice:** Quyền: `network.manage`. Chỉ gửi trường cần đổi.

<a id="putapiv1adminpatternsidstops"></a>

### PUT `/api/v1/admin/patterns/{id}/stops`

**Params:** path `{"id":101}`

**Req**

```json
{"stops":[{"stopId":101,"sequence":1,"distanceMeters":0}]}
```

**Res 200**

```json
{
  "id": 101, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon", "direction": "Outbound",
  "version": 1, "status": "Published",
  "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
  "stops": [{"stopId":101,"sequence":1,"distanceMeters":0}]
}
```

**Notice:** Quyền: `network.manage`. Thay toàn bộ danh sách trạm theo thứ tự sequence. API đề xuất.

<a id="postapiv1adminroutesidpublish"></a>

### POST `/api/v1/admin/routes/{id}/publish`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "code": "01", "name": "Ben Thanh - Cho Lon", "description": null, "color": "#2C7BE5",
  "status": "Published",
  "patterns": [
    {
      "id": 11, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon",
      "direction": "Outbound", "version": 1, "status": "Published",
      "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
      "stops": [
        {
          "stopId": 101, "sequence": 1, "distanceMeters": 0,
          "stop": {
            "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
            "longitude": 106.6981, "isAccessible": true, "status": "Active"
          }
        }
      ]
    }
  ],
  "activeAlerts": [
    {
      "id": 701, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
      "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
      "routeId": null, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
    }
  ]
}
```

**Notice:** Quyền: `network.manage`. Kiểm tra dữ liệu trước khi công bố; giữ nguyên snapshot của chuyến lịch sử. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="postapiv1adminpatternsidpublish"></a>

### POST `/api/v1/admin/patterns/{id}/publish`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "routeId": 1, "patternCode": "OUTBOUND", "name": "Ben Thanh to Cho Lon", "direction": "Outbound",
  "version": 1, "status": "Published",
  "geometry": {"type":"LineString","coordinates":[[106.6981,10.7724],[106.685,10.765]]},
  "stops": [
    {
      "stopId": 101, "sequence": 1, "distanceMeters": 0,
      "stop": {
        "id": 101, "code": "BEN-THANH", "name": "Ben Thanh Station", "address": null, "latitude": 10.7724,
        "longitude": 106.6981, "isAccessible": true, "status": "Active"
      }
    }
  ]
}
```

**Notice:** Quyền: `network.manage`. Kiểm tra dữ liệu trước khi công bố; giữ nguyên snapshot của chuyến lịch sử. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="module-scheduling"></a>

## Scheduling — Lịch chạy

- [GET /api/v1/routes/{routeId}/timetable](#getapiv1routesrouteidtimetable)
- [GET /api/v1/admin/calendars](#getapiv1admincalendars)
- [POST /api/v1/admin/calendars](#postapiv1admincalendars)
- [GET /api/v1/admin/calendars/{id}](#getapiv1admincalendarsid)
- [PATCH /api/v1/admin/calendars/{id}](#patchapiv1admincalendarsid)
- [GET /api/v1/admin/trip-plans](#getapiv1admintripplans)
- [POST /api/v1/admin/trip-plans](#postapiv1admintripplans)
- [GET /api/v1/admin/trip-plans/{id}](#getapiv1admintripplansid)
- [PATCH /api/v1/admin/trip-plans/{id}](#patchapiv1admintripplansid)
- [POST /api/v1/admin/calendars/{id}/publish](#postapiv1admincalendarsidpublish)
- [PUT /api/v1/admin/trip-plans/{id}/stop-times](#putapiv1admintripplansidstoptimes)
- [POST /api/v1/admin/trip-plans/{id}/publish](#postapiv1admintripplansidpublish)
- [POST /api/v1/admin/trips/generate](#postapiv1admintripsgenerate)

<a id="getapiv1routesrouteidtimetable"></a>

### GET `/api/v1/routes/{routeId}/timetable`

**Params:** path `{"routeId":1}`; query `{"serviceDate":"2026-10-26"}`

**Req:** Không có body.

**Res 200**

```json
{
  "routeId": 1, "serviceDate": "2026-10-26",
  "departures": [{"tripPlanId":31,"patternId":11,"headsign":"Cho Lon","departureSeconds":28800,"serviceDate":"2026-10-26"}]
}
```

**Notice:** Quyền: `Public`. Chỉ trả dữ liệu tuyến đã công bố. Theo ngày dịch vụ và lịch đã công bố. API đề xuất.

<a id="getapiv1admincalendars"></a>

### GET `/api/v1/admin/calendars`

**Params:** query `{"q":"01","status":"Published","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 21, "name": "Weekdays", "startDate": "2026-01-01", "endDate": "2026-12-31", "monday": true,
      "tuesday": true, "wednesday": true, "thursday": true, "friday": true, "saturday": false,
      "sunday": false, "exceptions": [{"serviceDate":"2026-10-26","exceptionType":"Added"}],
      "status": "Published"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `schedule.manage`. API đề xuất.

<a id="postapiv1admincalendars"></a>

### POST `/api/v1/admin/calendars`

**Params:** Không.

**Req**

```json
{
  "name": "Weekdays", "startDate": "2026-01-01", "endDate": "2026-12-31", "monday": true, "tuesday": true,
  "wednesday": true, "thursday": true, "friday": true, "saturday": false, "sunday": false,
  "exceptions": [{"serviceDate":"2026-10-26","exceptionType":"Added"}], "status": "Draft"
}
```

**Res 201**

```json
{
  "id": 21, "name": "Weekdays", "startDate": "2026-01-01", "endDate": "2026-12-31", "monday": true,
  "tuesday": true, "wednesday": true, "thursday": true, "friday": true, "saturday": false, "sunday": false,
  "exceptions": [{"serviceDate":"2026-10-26","exceptionType":"Added"}], "status": "Draft"
}
```

**Notice:** Quyền: `schedule.manage`. API đề xuất.

<a id="getapiv1admincalendarsid"></a>

### GET `/api/v1/admin/calendars/{id}`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "name": "Weekdays", "startDate": "2026-01-01", "endDate": "2026-12-31", "monday": true,
  "tuesday": true, "wednesday": true, "thursday": true, "friday": true, "saturday": false, "sunday": false,
  "exceptions": [{"serviceDate":"2026-10-26","exceptionType":"Added"}], "status": "Published"
}
```

**Notice:** Quyền: `schedule.manage`. API đề xuất.

<a id="patchapiv1admincalendarsid"></a>

### PATCH `/api/v1/admin/calendars/{id}`

**Params:** path `{"id":1}`

**Req**

```json
{"name":"Weekdays"}
```

**Res 200**

```json
{
  "id": 1, "name": "Weekdays", "startDate": "2026-01-01", "endDate": "2026-12-31", "monday": true,
  "tuesday": true, "wednesday": true, "thursday": true, "friday": true, "saturday": false, "sunday": false,
  "exceptions": [{"serviceDate":"2026-10-26","exceptionType":"Added"}], "status": "Published"
}
```

**Notice:** Quyền: `schedule.manage`. Chỉ gửi trường cần đổi.

<a id="getapiv1admintripplans"></a>

### GET `/api/v1/admin/trip-plans`

**Params:** query `{"q":"01","status":"Published","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 31, "routePatternId": 11, "serviceCalendarId": 21, "publicHeadsign": "Cho Lon",
      "plannedStartSeconds": 28800, "status": "Published",
      "stopTimes": [{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}]
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `schedule.manage`.

<a id="postapiv1admintripplans"></a>

### POST `/api/v1/admin/trip-plans`

**Params:** Không.

**Req**

```json
{"routePatternId":11,"serviceCalendarId":21,"publicHeadsign":"Cho Lon","plannedStartSeconds":28800}
```

**Res 201**

```json
{
  "id": 31, "routePatternId": 11, "serviceCalendarId": 21, "publicHeadsign": "Cho Lon",
  "plannedStartSeconds": 28800, "status": "Published",
  "stopTimes": [{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}]
}
```

**Notice:** Quyền: `schedule.manage`.

<a id="getapiv1admintripplansid"></a>

### GET `/api/v1/admin/trip-plans/{id}`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "routePatternId": 11, "serviceCalendarId": 21, "publicHeadsign": "Cho Lon",
  "plannedStartSeconds": 28800, "status": "Published",
  "stopTimes": [{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}]
}
```

**Notice:** Quyền: `schedule.manage`. API đề xuất.

<a id="patchapiv1admintripplansid"></a>

### PATCH `/api/v1/admin/trip-plans/{id}`

**Params:** path `{"id":1}`

**Req**

```json
{"publicHeadsign":"Cho Lon"}
```

**Res 200**

```json
{
  "id": 1, "routePatternId": 11, "serviceCalendarId": 21, "publicHeadsign": "Cho Lon",
  "plannedStartSeconds": 28800, "status": "Published",
  "stopTimes": [{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}]
}
```

**Notice:** Quyền: `schedule.manage`. Chỉ gửi trường cần đổi.

<a id="postapiv1admincalendarsidpublish"></a>

### POST `/api/v1/admin/calendars/{id}/publish`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "name": "Weekdays", "startDate": "2026-01-01", "endDate": "2026-12-31", "monday": true,
  "tuesday": true, "wednesday": true, "thursday": true, "friday": true, "saturday": false, "sunday": false,
  "exceptions": [{"serviceDate":"2026-10-26","exceptionType":"Added"}], "status": "Published"
}
```

**Notice:** Quyền: `schedule.manage`. Kiểm tra dữ liệu trước khi công bố; giữ nguyên snapshot của chuyến lịch sử. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="putapiv1admintripplansidstoptimes"></a>

### PUT `/api/v1/admin/trip-plans/{id}/stop-times`

**Params:** path `{"id":1}`

**Req**

```json
{"stopTimes":[{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}]}
```

**Res 200**

```json
{
  "id": 1, "routePatternId": 11, "serviceCalendarId": 21, "publicHeadsign": "Cho Lon",
  "plannedStartSeconds": 28800, "status": "Published",
  "stopTimes": [{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}]
}
```

**Notice:** Quyền: `schedule.manage`. Thay toàn bộ giờ qua trạm; arrival/departure tính bằng giây từ đầu ngày dịch vụ. API đề xuất.

<a id="postapiv1admintripplansidpublish"></a>

### POST `/api/v1/admin/trip-plans/{id}/publish`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "routePatternId": 11, "serviceCalendarId": 21, "publicHeadsign": "Cho Lon",
  "plannedStartSeconds": 28800, "status": "Published",
  "stopTimes": [{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}]
}
```

**Notice:** Quyền: `schedule.manage`. Kiểm tra dữ liệu trước khi công bố; giữ nguyên snapshot của chuyến lịch sử. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="postapiv1admintripsgenerate"></a>

### POST `/api/v1/admin/trips/generate`

**Params:** Không.

**Req**

```json
{"serviceDate":"2026-10-26"}
```

**Res 200**

```json
{"serviceDate":"2026-10-26","createdCount":10,"existingCount":0}
```

**Notice:** Quyền: `schedule.manage`. Sinh chuyến theo ngày dịch vụ; không sinh trùng khi gọi lại. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="module-fleetworkforce"></a>

## FleetWorkforce — Xe và tài xế

- [GET /api/v1/admin/vehicles](#getapiv1adminvehicles)
- [POST /api/v1/admin/vehicles](#postapiv1adminvehicles)
- [GET /api/v1/admin/vehicles/{id}](#getapiv1adminvehiclesid)
- [PATCH /api/v1/admin/vehicles/{id}](#patchapiv1adminvehiclesid)
- [GET /api/v1/admin/drivers](#getapiv1admindrivers)
- [POST /api/v1/admin/drivers](#postapiv1admindrivers)
- [GET /api/v1/admin/drivers/{userId}](#getapiv1admindriversuserid)
- [PATCH /api/v1/admin/drivers/{userId}](#patchapiv1admindriversuserid)

<a id="getapiv1adminvehicles"></a>

### GET `/api/v1/admin/vehicles`

**Params:** query `{"q":"01","status":"Available","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 201, "fleetNumber": "BUS-201", "publicLabel": "Bus 201", "plateNumber": null, "capacity": 60,
      "status": "Available"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `operations.read.all (GET); assigned admin fleet permission for writes`.

<a id="postapiv1adminvehicles"></a>

### POST `/api/v1/admin/vehicles`

**Params:** Không.

**Req**

```json
{"fleetNumber":"BUS-201","publicLabel":"Bus 201","plateNumber":"59B-12345","capacity":60,"status":"Available"}
```

**Res 201**

```json
{
  "id": 201, "fleetNumber": "BUS-201", "publicLabel": "Bus 201", "plateNumber": "59B-12345", "capacity": 60,
  "status": "Available"
}
```

**Notice:** Quyền: `operations.read.all (GET); assigned admin fleet permission for writes`.

<a id="getapiv1adminvehiclesid"></a>

### GET `/api/v1/admin/vehicles/{id}`

**Params:** path `{"id":201}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 201, "fleetNumber": "BUS-201", "publicLabel": "Bus 201", "plateNumber": null, "capacity": 60,
  "status": "Available"
}
```

**Notice:** Quyền: `operations.read.all (GET); assigned admin fleet permission for writes`. API đề xuất.

<a id="patchapiv1adminvehiclesid"></a>

### PATCH `/api/v1/admin/vehicles/{id}`

**Params:** path `{"id":201}`

**Req**

```json
{"publicLabel":"Bus 201"}
```

**Res 200**

```json
{
  "id": 201, "fleetNumber": "BUS-201", "publicLabel": "Bus 201", "plateNumber": null, "capacity": 60,
  "status": "Available"
}
```

**Notice:** Quyền: `operations.read.all (GET); assigned admin fleet permission for writes`. Chỉ gửi trường cần đổi.

<a id="getapiv1admindrivers"></a>

### GET `/api/v1/admin/drivers`

**Params:** query `{"q":"01","status":"Active","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "userId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Tran Van B",
      "employeeCode": "DRV-020", "eligibilityStatus": "Active", "licenseReference": null,
      "approvedAtUtc": "2026-10-26T04:00:00Z"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `operations.read.all (GET); admin driver management for writes`.

<a id="postapiv1admindrivers"></a>

### POST `/api/v1/admin/drivers`

**Params:** Không.

**Req**

```json
{
  "userId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "employeeCode": "DRV-020", "eligibilityStatus": "Pending",
  "licenseReference": "LICENSE-REF"
}
```

**Res 201**

```json
{
  "userId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Tran Van B", "employeeCode": "DRV-020",
  "eligibilityStatus": "Pending", "licenseReference": "LICENSE-REF", "approvedAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `operations.read.all (GET); admin driver management for writes`.

<a id="getapiv1admindriversuserid"></a>

### GET `/api/v1/admin/drivers/{userId}`

**Params:** path `{"userId":"96f2b5ab-58ef-473e-a86d-61ba24d9b811"}`

**Req:** Không có body.

**Res 200**

```json
{
  "userId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Tran Van B", "employeeCode": "DRV-020",
  "eligibilityStatus": "Active", "licenseReference": null, "approvedAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `operations.read.all (GET); admin driver management for writes`. API đề xuất.

<a id="patchapiv1admindriversuserid"></a>

### PATCH `/api/v1/admin/drivers/{userId}`

**Params:** path `{"userId":"96f2b5ab-58ef-473e-a86d-61ba24d9b811"}`

**Req**

```json
{"eligibilityStatus":"Pending"}
```

**Res 200**

```json
{
  "userId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Tran Van B", "employeeCode": "DRV-020",
  "eligibilityStatus": "Pending", "licenseReference": null, "approvedAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `operations.read.all (GET); admin driver management for writes`. Chỉ gửi trường cần đổi.

<a id="module-operations"></a>

## Operations — Vận hành chuyến

- [GET /api/v1/trips/{tripId}](#getapiv1tripstripid)
- [GET /api/v1/driver/assignments](#getapiv1driverassignments)
- [POST /api/v1/driver/assignments/{id}/accept](#postapiv1driverassignmentsidaccept)
- [GET /api/v1/driver/trips/current](#getapiv1drivertripscurrent)
- [POST /api/v1/driver/trips/{id}/start](#postapiv1drivertripsidstart)
- [POST /api/v1/driver/trips/{id}/pause](#postapiv1drivertripsidpause)
- [POST /api/v1/driver/trips/{id}/resume](#postapiv1drivertripsidresume)
- [POST /api/v1/driver/trips/{id}/complete](#postapiv1drivertripsidcomplete)
- [POST /api/v1/driver/trips/{id}/stops/arrive](#postapiv1drivertripsidstopsarrive)
- [POST /api/v1/driver/trips/{id}/stops/skip](#postapiv1drivertripsidstopsskip)
- [GET /api/v1/driver/incidents](#getapiv1driverincidents)
- [POST /api/v1/driver/incidents](#postapiv1driverincidents)
- [GET /api/v1/driver/trips/history](#getapiv1drivertripshistory)
- [GET /api/v1/admin/trips](#getapiv1admintrips)
- [GET /api/v1/admin/trips/{id}](#getapiv1admintripsid)
- [POST /api/v1/admin/trips/{id}/assignments](#postapiv1admintripsidassignments)
- [DELETE /api/v1/admin/trips/{id}/assignments](#deleteapiv1admintripsidassignments)
- [POST /api/v1/admin/trips/{id}/commands](#postapiv1admintripsidcommands)
- [GET /api/v1/admin/operations/snapshot](#getapiv1adminoperationssnapshot)

<a id="getapiv1tripstripid"></a>

### GET `/api/v1/trips/{tripId}`

**Params:** path `{"tripId":5001}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 5001, "routeId": 1, "routePatternId": 11, "serviceDate": "2026-10-26", "publicHeadsign": "Cho Lon",
  "status": "InProgress", "version": 3, "plannedStartAtUtc": "2026-10-26T01:00:00Z",
  "vehicle": {"id":201,"fleetNumber":"BUS-201","publicLabel":"Bus 201","status":"InService"},
  "nextStopId": null, "progressPercent": 35.2,
  "stopTimesSnapshot": [{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}]
}
```

**Notice:** Quyền: `Public`. Public projection; không trả thông tin liên hệ tài xế.

<a id="getapiv1driverassignments"></a>

### GET `/api/v1/driver/assignments`

**Params:** query `{"page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 301, "tripId": 5001, "driverUserId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "vehicleId": 201,
      "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T03:00:00Z", "status": "Assigned",
      "assignedAtUtc": "2026-10-26T04:00:00Z"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `trip.read.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại.

<a id="postapiv1driverassignmentsidaccept"></a>

### POST `/api/v1/driver/assignments/{id}/accept`

**Params:** path `{"id":5001}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 5001, "tripId": 5001, "driverUserId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "vehicleId": 201,
  "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T03:00:00Z", "status": "Accepted",
  "assignedAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `trip.execute.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. Xác nhận phân công, không tự bắt đầu chuyến. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="getapiv1drivertripscurrent"></a>

### GET `/api/v1/driver/trips/current`

**Params:** Không.

**Req:** Không có body.

**Res 200**

```json
{
  "id": 5001, "tripPlanId": 31, "routeId": 1, "routePatternId": 11, "serviceDate": "2026-10-26",
  "publicHeadsign": "Cho Lon", "status": "InProgress", "version": 3,
  "plannedStartAtUtc": "2026-10-26T01:00:00Z", "startedAtUtc": null, "endedAtUtc": null,
  "vehicle": {
    "id": 201, "fleetNumber": "BUS-201", "publicLabel": "Bus 201", "plateNumber": null, "capacity": 60,
    "status": "Available"
  },
  "nextStopId": null, "progressPercent": 35.2,
  "stopTimesSnapshot": [{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}],
  "assignment": {
    "id": 301, "tripId": 5001, "driverUserId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "vehicleId": 201,
    "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T03:00:00Z", "status": "Assigned",
    "assignedAtUtc": "2026-10-26T04:00:00Z"
  }
}
```

**Notice:** Quyền: `trip.read.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại.

<a id="postapiv1drivertripsidstart"></a>

### POST `/api/v1/driver/trips/{id}/start`

**Params:** path `{"id":5001}`

**Req**

```json
{"expectedVersion":2}
```

**Res 200**

```json
{
  "tripId": 5001, "oldStatus": "Ready", "status": "InProgress", "version": 3, "eventSequence": 4,
  "occurredAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `trip.execute.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. Tài khoản Active và chuyến Ready mới được bắt đầu. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

<a id="postapiv1drivertripsidpause"></a>

### POST `/api/v1/driver/trips/{id}/pause`

**Params:** path `{"id":5001}`

**Req**

```json
{"expectedVersion":3,"reason":"Temporary mechanical check"}
```

**Res 200**

```json
{
  "tripId": 5001, "oldStatus": "InProgress", "status": "Paused", "version": 4, "eventSequence": 4,
  "occurredAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `trip.execute.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. Tuân thủ state machine; retry không tạo sự kiện trùng. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

<a id="postapiv1drivertripsidresume"></a>

### POST `/api/v1/driver/trips/{id}/resume`

**Params:** path `{"id":5001}`

**Req**

```json
{"expectedVersion":2}
```

**Res 200**

```json
{
  "tripId": 5001, "oldStatus": "Paused", "status": "InProgress", "version": 3, "eventSequence": 4,
  "occurredAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `trip.execute.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. Tuân thủ state machine; retry không tạo sự kiện trùng. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

<a id="postapiv1drivertripsidcomplete"></a>

### POST `/api/v1/driver/trips/{id}/complete`

**Params:** path `{"id":5001}`

**Req**

```json
{"expectedVersion":2}
```

**Res 200**

```json
{
  "tripId": 5001, "oldStatus": "InProgress", "status": "Completed", "version": 3, "eventSequence": 4,
  "occurredAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `trip.execute.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. Tuân thủ state machine; retry không tạo sự kiện trùng. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

<a id="postapiv1drivertripsidstopsarrive"></a>

### POST `/api/v1/driver/trips/{id}/stops/arrive`

**Params:** path `{"id":5001}`

**Req**

```json
{"stopId":101,"stopSequence":1,"expectedVersion":3}
```

**Res 200**

```json
{
  "tripId": 5001, "eventType": "StopArrive", "stopId": 101, "stopSequence": 1, "tripVersion": 4,
  "eventSequence": 8, "occurredAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `trip.execute.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. Kiểm tra thứ tự trạm; bỏ trạm phải có reason. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="postapiv1drivertripsidstopsskip"></a>

### POST `/api/v1/driver/trips/{id}/stops/skip`

**Params:** path `{"id":5001}`

**Req**

```json
{"stopId":101,"stopSequence":1,"reason":"Stop closed","expectedVersion":3}
```

**Res 200**

```json
{
  "tripId": 5001, "eventType": "StopSkip", "stopId": 101, "stopSequence": 1, "tripVersion": 4,
  "eventSequence": 8, "occurredAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `trip.execute.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. Kiểm tra thứ tự trạm; bỏ trạm phải có reason. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="getapiv1driverincidents"></a>

### GET `/api/v1/driver/incidents`

**Params:** query `{"page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 901, "tripId": null, "vehicleId": null, "category": "MechanicalIssue",
      "description": "Vehicle requires inspection", "impact": "Medium",
      "reportedByUserId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "occurredAtUtc": "2026-10-26T04:00:00Z"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `Driver/own`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. API đề xuất.

<a id="postapiv1driverincidents"></a>

### POST `/api/v1/driver/incidents`

**Params:** Không.

**Req**

```json
{"tripId":5001,"category":"MechanicalIssue","description":"Vehicle requires inspection","impact":"Medium"}
```

**Res 201**

```json
{
  "id": 901, "tripId": 5001, "vehicleId": null, "category": "MechanicalIssue",
  "description": "Vehicle requires inspection", "impact": "Medium",
  "reportedByUserId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "occurredAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `Driver active + trip ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. Ví dụ gắn chuyến; sự cố chỉ gắn xe chưa chốt cách lưu trong database.

<a id="getapiv1drivertripshistory"></a>

### GET `/api/v1/driver/trips/history`

**Params:** query `{"fromDate":"2026-10-01","toDate":"2026-10-26","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 5001, "tripPlanId": 31, "routeId": 1, "routePatternId": 11, "serviceDate": "2026-10-26",
      "publicHeadsign": "Cho Lon", "status": "Ready", "plannedStartAtUtc": "2026-10-26T01:00:00Z",
      "version": 2,
      "vehicle": {
        "id": 201, "fleetNumber": "BUS-201", "publicLabel": "Bus 201", "plateNumber": null, "capacity": 60,
        "status": "Available"
      }
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `Driver/own`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. API đề xuất.

<a id="getapiv1admintrips"></a>

### GET `/api/v1/admin/trips`

**Params:** query `{"serviceDate":"2026-10-26","routeId":1,"status":"InProgress","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 5001, "tripPlanId": 31, "routeId": 1, "routePatternId": 11, "serviceDate": "2026-10-26",
      "publicHeadsign": "Cho Lon", "status": "Ready", "plannedStartAtUtc": "2026-10-26T01:00:00Z",
      "version": 2,
      "vehicle": {
        "id": 201, "fleetNumber": "BUS-201", "publicLabel": "Bus 201", "plateNumber": null, "capacity": 60,
        "status": "Available"
      }
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `operations.read.all`. API đề xuất.

<a id="getapiv1admintripsid"></a>

### GET `/api/v1/admin/trips/{id}`

**Params:** path `{"id":5001}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 5001, "tripPlanId": 31, "routeId": 1, "routePatternId": 11, "serviceDate": "2026-10-26",
  "publicHeadsign": "Cho Lon", "status": "InProgress", "version": 3,
  "plannedStartAtUtc": "2026-10-26T01:00:00Z", "startedAtUtc": null, "endedAtUtc": null,
  "vehicle": {
    "id": 201, "fleetNumber": "BUS-201", "publicLabel": "Bus 201", "plateNumber": null, "capacity": 60,
    "status": "Available"
  },
  "nextStopId": null, "progressPercent": 35.2,
  "stopTimesSnapshot": [{"stopId":101,"sequence":1,"arrivalSeconds":28800,"departureSeconds":28830}],
  "assignment": {
    "id": 301, "tripId": 5001, "driverUserId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "vehicleId": 201,
    "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T03:00:00Z", "status": "Assigned",
    "assignedAtUtc": "2026-10-26T04:00:00Z"
  }
}
```

**Notice:** Quyền: `operations.read.all`. API đề xuất.

<a id="postapiv1admintripsidassignments"></a>

### POST `/api/v1/admin/trips/{id}/assignments`

**Params:** path `{"id":5001}`

**Req**

```json
{
  "driverUserId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "vehicleId": 201,
  "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T03:00:00Z", "expectedVersion": 1
}
```

**Res 201**

```json
{
  "id": 5001, "tripId": 5001, "driverUserId": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "vehicleId": 201,
  "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T03:00:00Z", "status": "Assigned",
  "assignedAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `assignments.manage`. Chặn trùng tài xế/xe trong cùng khoảng thời gian; kiểm tra trong transaction. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

<a id="deleteapiv1admintripsidassignments"></a>

### DELETE `/api/v1/admin/trips/{id}/assignments`

**Params:** path `{"id":5001}`

**Req:** Không có body.

**Res 204:** Không có body.

**Notice:** Quyền: `assignments.manage`. Kiểm tra trạng thái trước khi hủy; giữ lịch sử và audit.

<a id="postapiv1admintripsidcommands"></a>

### POST `/api/v1/admin/trips/{id}/commands`

**Params:** path `{"id":5001}`

**Req**

```json
{"command":"Cancel","expectedVersion":2,"reason":"Service interruption","impact":"High"}
```

**Res 200**

```json
{
  "tripId": 5001, "oldStatus": "Ready", "status": "Cancelled", "version": 3, "eventSequence": 4,
  "occurredAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `operations override permission (TBD)`. Bắt buộc reason, expectedVersion và audit; permission override còn cần chốt. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

<a id="getapiv1adminoperationssnapshot"></a>

### GET `/api/v1/admin/operations/snapshot`

**Params:** query `{"routeId":1,"driverUserId":"96f2b5ab-58ef-473e-a86d-61ba24d9b811","freshness":"Live","status":"Published"}`

**Req:** Không có body.

**Res 200**

```json
{
  "generatedAtUtc": "2026-10-26T04:00:00Z",
  "counts": {"inProgress":15,"paused":2,"staleVehicles":3,"offlineVehicles":1},
  "vehicles": [
    {
      "vehicleId": 201, "tripId": 5001, "latitude": 10.7769, "longitude": 106.7009, "headingDegrees": 90,
      "speedKmh": 25, "capturedAtUtc": "2026-10-26T01:15:05Z", "receivedAtUtc": "2026-10-26T01:15:06Z",
      "freshness": "Live", "version": 55
    }
  ],
  "activeAlerts": [
    {
      "id": 701, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
      "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
      "routeId": null, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
    }
  ]
}
```

**Notice:** Quyền: `operations.read.all`.

<a id="module-trackingeta"></a>

## TrackingETA — GPS và ETA

- [GET /api/v1/routes/{routeId}/vehicles](#getapiv1routesrouteidvehicles)
- [GET /api/v1/stops/{stopId}/arrivals](#getapiv1stopsstopidarrivals)
- [POST /api/v1/driver/trips/{id}/locations](#postapiv1drivertripsidlocations)

<a id="getapiv1routesrouteidvehicles"></a>

### GET `/api/v1/routes/{routeId}/vehicles`

**Params:** path `{"routeId":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "routeId": 1, "snapshotAtUtc": "2026-10-26T04:00:00Z",
  "vehicles": [
    {
      "vehicleId": 201, "tripId": 5001, "latitude": 10.7769, "longitude": 106.7009, "headingDegrees": 90,
      "speedKmh": 25, "capturedAtUtc": "2026-10-26T01:15:05Z", "receivedAtUtc": "2026-10-26T01:15:06Z",
      "freshness": "Live", "version": 55
    }
  ]
}
```

**Notice:** Quyền: `Public`. Chỉ trả dữ liệu tuyến đã công bố. Chỉ vị trí xe đang phục vụ; phân biệt Live/Stale/Offline.

<a id="getapiv1stopsstopidarrivals"></a>

### GET `/api/v1/stops/{stopId}/arrivals`

**Params:** path `{"stopId":101}`

**Req:** Không có body.

**Res 200**

```json
{
  "stopId": 101, "snapshotAtUtc": "2026-10-26T04:00:00Z",
  "arrivals": [
    {
      "tripId": 5001, "stopId": 101, "scheduledArrivalAtUtc": "2026-10-26T01:25:00Z",
      "predictedArrivalAtUtc": null, "calculatedAtUtc": null, "source": "GpsEstimate", "confidence": null,
      "status": "Live"
    }
  ]
}
```

**Notice:** Quyền: `Public`. ETA có thể ScheduledOnly/Unavailable; không hiển thị dự đoán khi thiếu GPS đáng tin cậy.

<a id="postapiv1drivertripsidlocations"></a>

### POST `/api/v1/driver/trips/{id}/locations`

**Params:** path `{"id":5001}`

**Req**

```json
{
  "latitude": 10.7769, "longitude": 106.7009, "accuracyMeters": 8.5, "headingDegrees": 90, "speedKmh": 25,
  "capturedAtUtc": "2026-10-26T01:15:05Z", "sequence": 152
}
```

**Res 200**

```json
{
  "accepted": true, "vehicleId": 201, "tripId": 5001, "sequence": 152, "version": 55,
  "receivedAtUtc": "2026-10-26T01:15:06Z", "isUsableForEta": true
}
```

**Notice:** Quyền: `location.publish.assigned + ownership`. Chỉ dữ liệu/chuyến được giao cho tài xế hiện tại. Từ chối GPS sai, quá cũ hoặc sequence không tăng; chỉ broadcast sau khi nhận hợp lệ.

<a id="module-passengerexperience"></a>

## PassengerExperience — Yêu thích và thông báo

- [GET /api/v1/me/favorites](#getapiv1mefavorites)
- [POST /api/v1/me/favorites](#postapiv1mefavorites)
- [DELETE /api/v1/me/favorites/{id}](#deleteapiv1mefavoritesid)
- [GET /api/v1/me/subscriptions](#getapiv1mesubscriptions)
- [POST /api/v1/me/subscriptions](#postapiv1mesubscriptions)
- [PUT /api/v1/me/subscriptions/{id}](#putapiv1mesubscriptionsid)
- [DELETE /api/v1/me/subscriptions/{id}](#deleteapiv1mesubscriptionsid)

<a id="getapiv1mefavorites"></a>

### GET `/api/v1/me/favorites`

**Params:** query `{"page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [{"id":51,"type":"Route","routeId":1,"stopId":null,"createdAtUtc":"2026-10-26T04:00:00Z"}],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `Authenticated/own`.

<a id="postapiv1mefavorites"></a>

### POST `/api/v1/me/favorites`

**Params:** Không.

**Req**

```json
{"type":"Route","routeId":1}
```

**Res 201**

```json
{"id":51,"type":"Route","routeId":1,"stopId":null,"createdAtUtc":"2026-10-26T04:00:00Z"}
```

**Notice:** Quyền: `Authenticated/own`. Chọn đúng một routeId hoặc stopId; không lưu trùng.

<a id="deleteapiv1mefavoritesid"></a>

### DELETE `/api/v1/me/favorites/{id}`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 204:** Không có body.

**Notice:** Quyền: `Authenticated/own`.

<a id="getapiv1mesubscriptions"></a>

### GET `/api/v1/me/subscriptions`

**Params:** query `{"page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 61, "routeId": 1, "stopId": null, "subscriptionType": "Delay", "channel": "InApp",
      "isEnabled": true, "createdAtUtc": "2026-10-26T04:00:00Z"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `Authenticated/own`. POST tạo mới; PUT sửa bản ghi của mình; kênh thông báo còn cần chốt.

<a id="postapiv1mesubscriptions"></a>

### POST `/api/v1/me/subscriptions`

**Params:** Không.

**Req**

```json
{"routeId":1,"subscriptionType":"Delay","channel":"InApp","isEnabled":true}
```

**Res 201**

```json
{
  "id": 61, "routeId": 1, "stopId": null, "subscriptionType": "Delay", "channel": "InApp", "isEnabled": true,
  "createdAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `Authenticated/own`. POST tạo mới; PUT sửa bản ghi của mình; kênh thông báo còn cần chốt. API đề xuất.

<a id="putapiv1mesubscriptionsid"></a>

### PUT `/api/v1/me/subscriptions/{id}`

**Params:** path `{"id":1}`

**Req**

```json
{"routeId":1,"subscriptionType":"Delay","channel":"InApp","isEnabled":true}
```

**Res 200**

```json
{
  "id": 1, "routeId": 1, "stopId": null, "subscriptionType": "Delay", "channel": "InApp", "isEnabled": true,
  "createdAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `Authenticated/own`. POST tạo mới; PUT sửa bản ghi của mình; kênh thông báo còn cần chốt.

<a id="deleteapiv1mesubscriptionsid"></a>

### DELETE `/api/v1/me/subscriptions/{id}`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 204:** Không có body.

**Notice:** Quyền: `Authenticated/own`. POST tạo mới; PUT sửa bản ghi của mình; kênh thông báo còn cần chốt. API đề xuất.

<a id="module-alertsreporting"></a>

## AlertsReporting — Cảnh báo và báo cáo

- [GET /api/v1/alerts](#getapiv1alerts)
- [GET /api/v1/admin/alerts](#getapiv1adminalerts)
- [POST /api/v1/admin/alerts](#postapiv1adminalerts)
- [GET /api/v1/admin/alerts/{id}](#getapiv1adminalertsid)
- [PATCH /api/v1/admin/alerts/{id}](#patchapiv1adminalertsid)
- [POST /api/v1/admin/alerts/{id}/publish](#postapiv1adminalertsidpublish)
- [POST /api/v1/admin/alerts/{id}/end](#postapiv1adminalertsidend)
- [GET /api/v1/admin/reports/on-time](#getapiv1adminreportsontime)
- [GET /api/v1/admin/reports/trips](#getapiv1adminreportstrips)
- [GET /api/v1/admin/reports/gps-coverage](#getapiv1adminreportsgpscoverage)
- [GET /api/v1/admin/reports/export](#getapiv1adminreportsexport)
- [GET /api/v1/admin/audit-logs](#getapiv1adminauditlogs)

<a id="getapiv1alerts"></a>

### GET `/api/v1/alerts`

**Params:** query `{"routeId":1,"page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 701, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
      "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
      "routeId": 1, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `Public`.

<a id="getapiv1adminalerts"></a>

### GET `/api/v1/admin/alerts`

**Params:** query `{"q":"01","status":"Published","page":1,"pageSize":20}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 701, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
      "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
      "routeId": 1, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `alerts.manage`.

<a id="postapiv1adminalerts"></a>

### POST `/api/v1/admin/alerts`

**Params:** Không.

**Req**

```json
{
  "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
  "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z", "routeId": 1
}
```

**Res 201**

```json
{
  "id": 701, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
  "status": "Draft", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z", "routeId": 1,
  "stopId": null, "tripId": null
}
```

**Notice:** Quyền: `alerts.manage`. Chọn đúng một routeId/stopId/tripId; startsAtUtc phải trước endsAtUtc.

<a id="getapiv1adminalertsid"></a>

### GET `/api/v1/admin/alerts/{id}`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
  "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
  "routeId": 1, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `alerts.manage`. API đề xuất.

<a id="patchapiv1adminalertsid"></a>

### PATCH `/api/v1/admin/alerts/{id}`

**Params:** path `{"id":1}`

**Req**

```json
{"title":"Route disruption"}
```

**Res 200**

```json
{
  "id": 1, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
  "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
  "routeId": 1, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `alerts.manage`. Chỉ gửi trường cần đổi. Chọn đúng một routeId/stopId/tripId; startsAtUtc phải trước endsAtUtc.

<a id="postapiv1adminalertsidpublish"></a>

### POST `/api/v1/admin/alerts/{id}/publish`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "id": 1, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
  "status": "Published", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z",
  "routeId": 1, "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `alerts.manage`. Kiểm tra dữ liệu trước khi công bố; giữ nguyên snapshot của chuyến lịch sử. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="postapiv1adminalertsidend"></a>

### POST `/api/v1/admin/alerts/{id}/end`

**Params:** path `{"id":1}`

**Req**

```json
{"reason":"Service restored"}
```

**Res 200**

```json
{
  "id": 1, "title": "Route disruption", "body": "Temporary road closure", "severity": "Warning",
  "status": "Ended", "startsAtUtc": "2026-10-26T01:00:00Z", "endsAtUtc": "2026-10-26T06:00:00Z", "routeId": 1,
  "stopId": null, "tripId": null, "publishedAtUtc": "2026-10-26T04:00:00Z"
}
```

**Notice:** Quyền: `alerts.manage`. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa. API đề xuất.

<a id="getapiv1adminreportsontime"></a>

### GET `/api/v1/admin/reports/on-time`

**Params:** query `{"fromDate":"2026-10-01","toDate":"2026-10-26","routeId":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "reportType": "trips", "fromDate": "2026-10-01", "toDate": "2026-10-26",
  "generatedAtUtc": "2026-10-26T04:00:00Z", "metrics": [{"name":"completedTrips","value":150,"unit":"trips"}]
}
```

**Notice:** Quyền: `operations.read.all / reporting policy`.

<a id="getapiv1adminreportstrips"></a>

### GET `/api/v1/admin/reports/trips`

**Params:** query `{"fromDate":"2026-10-01","toDate":"2026-10-26","routeId":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "reportType": "trips", "fromDate": "2026-10-01", "toDate": "2026-10-26",
  "generatedAtUtc": "2026-10-26T04:00:00Z", "metrics": [{"name":"completedTrips","value":150,"unit":"trips"}]
}
```

**Notice:** Quyền: `operations.read.all / reporting policy`.

<a id="getapiv1adminreportsgpscoverage"></a>

### GET `/api/v1/admin/reports/gps-coverage`

**Params:** query `{"fromDate":"2026-10-01","toDate":"2026-10-26","routeId":1}`

**Req:** Không có body.

**Res 200**

```json
{
  "reportType": "trips", "fromDate": "2026-10-01", "toDate": "2026-10-26",
  "generatedAtUtc": "2026-10-26T04:00:00Z", "metrics": [{"name":"completedTrips","value":150,"unit":"trips"}]
}
```

**Notice:** Quyền: `operations.read.all / reporting policy`.

<a id="getapiv1adminreportsexport"></a>

### GET `/api/v1/admin/reports/export`

**Params:** query `{"report":"trips","fromDate":"2026-10-01","toDate":"2026-10-26","routeId":1}`

**Req:** Không có body.

**Res 200:** `text/csv`; cột dưới đây minh họa, cấu trúc CSV chưa chốt.

```csv
serviceDate,completedTrips,cancelledTrips
2026-10-26,120,3
```

**Notice:** Quyền: `operations.read.all / reporting policy`. Trả CSV với cùng bộ lọc và quyền như báo cáo.

<a id="getapiv1adminauditlogs"></a>

### GET `/api/v1/admin/audit-logs`

**Params:** query `{"page":1,"pageSize":20,"actorUserId":"96f2b5ab-58ef-473e-a86d-61ba24d9b811","action":"TripAssignment.Created","entityType":"TripAssignment","correlationId":"req-a172","fromDate":"2026-10-01","toDate":"2026-10-26"}`

**Req:** Không có body.

**Res 200**

```json
{
  "items": [
    {
      "id": 801, "actorUserId": null, "action": "TripAssignment.Created", "entityType": "TripAssignment",
      "entityId": "301", "occurredAtUtc": "2026-10-26T04:00:00Z", "correlationId": "req-a172", "before": null,
      "after": null
    }
  ],
  "pagination": {"page":1,"pageSize":20,"totalCount":1,"totalPages":1}
}
```

**Notice:** Quyền: `audit.read`.

<a id="signalr"></a>

## SignalR

Hub: `/hubs/tracking`. Dùng cookie session và kiểm tra quyền tài nguyên.

| Method / event | Ví dụ params / payload | Notice |
|---|---|---|
| `SubscribeRoute` | `1` (`routeId`) | Route đã công bố hoặc có quyền nội bộ |
| `SubscribeTrip` | `5001` (`tripId`) | Chỉ dữ liệu được phép xem |
| `PublishLocation` | `5001` (`tripId`), `{"latitude":10.7769,"longitude":106.7009,"accuracyMeters":8.5,"headingDegrees":90,"speedKmh":25,"capturedAtUtc":"2026-10-27T01:15:05Z","sequence":152}` (`sample`) | Tài xế được giao; validation như REST GPS |
| `VehicleLocationUpdated` | `{"vehicleId":201,"tripId":5001,"latitude":10.7769,"longitude":106.7009,"headingDegrees":90,"capturedAtUtc":"2026-10-27T01:15:05Z","freshness":"Live"}` | Server → client |
| `TripStatusChanged` | `{"tripId":5001,"oldStatus":"Ready","newStatus":"InProgress"}` | Server → client |
| `ArrivalPredictionsUpdated` | `{"tripId":5001,"generatedAtUtc":"2026-10-27T01:15:05Z","predictions":[{"stopId":101,"predictedArrivalAtUtc":"2026-10-27T01:23:00Z","status":"Live"}]}` | Server → client |
| `ServiceAlertChanged` | `{"alertId":701,"status":"Published","severity":"Warning","routeId":1}` | Server → client |

Các event server bọc payload: `{eventId, entityId, version, occurredAtUtc, payload}`. Reconnect → subscribe lại và GET snapshot REST. Mất kết nối không tự kết thúc chuyến.
