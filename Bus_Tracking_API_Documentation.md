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
- [PassengerExperience — Hành trình, yêu thích và thông báo](#module-passengerexperience)
- [AlertsReporting — Cảnh báo và báo cáo](#module-alertsreporting)
- [SignalR](#signalr)

<a id="common"></a>

## Quy ước và lỗi

- JSON camelCase, thời điểm UTC. Ví dụ ID phải thay bằng dữ liệu thực tế; PATCH chỉ gửi trường cần đổi.
- Auth dùng cookie session. Request thay đổi dữ liệu gửi header `X-CSRF-TOKEN: <token>`; các header riêng ghi tại API.
- Params được tách thành `path` (thay vào URL) và `query` (sau dấu `?`). Ví dụ `path {"routeId":1}`, `query {"serviceDate":"2026-10-27"}` → `/api/v1/routes/1/timetable?serviceDate=2026-10-27`.
- Phân trang: `page ≥ 1`, `pageSize 1–100`. `Req` là body gửi lên, `Res` là body trả về; GET không gửi JSON body. Ví dụ chỉ minh họa một trường hợp thành công.
- Lỗi dùng `application/problem+json`, ví dụ HTTP 409:

```json
{"status":409,"code":"ASSIGNMENT_CONFLICT","detail":"Tài xế đã được phân công"}
```

Trong body Problem Details, `status`, `code`, `detail` bắt buộc; `errors` tùy chọn cho lỗi theo trường. Lỗi JSON/body/query binding của các endpoint đã triển khai trả Problem Details với code `INVALID_REQUEST` (400) hoặc `UNSUPPORTED_MEDIA_TYPE` (415). Lỗi validation có thêm `errors`. Middleware Identity hiện có có thể trả 401/403 không có body; client kiểm tra status và Content-Type trước khi đọc JSON. Mã thường gặp: 400 sai request, 401 chưa đăng nhập, 403 không đủ quyền, 404 không tìm thấy, 409 xung đột, 422 sai nghiệp vụ, 429 quá nhiều request.

<a id="module-identityaccess"></a>

## IdentityAccess — Danh tính và phân quyền

- [GET /auth/google/start](#getauthgooglestart)
- [GET /auth/google/callback](#getauthgooglecallback)
- [GET /auth/google/complete](#getauthgooglecomplete)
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

**Notice:** OIDC middleware xử lý callback tại đường dẫn này, sau đó redirect tới
`/auth/google/complete`. Lỗi của callback do authentication middleware xử lý,
không bảo đảm theo JSON Problem Details của các handler API. Frontend bắt đầu
đăng nhập ở `/auth/google/start`, không gọi callback trực tiếp.

<a id="getauthgooglecomplete"></a>

### GET `/auth/google/complete`

**Params:** Không. Đây là bước nội bộ của luồng trình duyệt.

**Req:** Cookie external được OIDC middleware bảo vệ; frontend không tự tạo ticket.

**Res 302:** Cấp cookie app session, xóa cookie external, redirect tới returnUrl
đã allowlist (`/` hoặc `/app`). Không có JSON body.

**Lỗi:** 400 returnUrl không hợp lệ, 401 external identity không hợp lệ/không có,
403 account bị khóa/vô hiệu hóa, 500 không hoàn tất đăng nhập. Các lỗi handler trả
Problem Details; không trả session key hoặc Google token trong JSON.

<a id="postauthlogout"></a>

### POST `/auth/logout`

**Params:** Không.

**Req:** Không có body.

**Res 204:** Không có body.

**Notice:** Quyền: `Authenticated`, bắt buộc cookie và `X-CSRF-TOKEN`. Hủy session và xóa cookie.

<a id="getauthcsrf"></a>

### GET `/auth/csrf`

**Params:** Không.

**Req:** Không có body.

**Res 200**

```json
{"token":"csrf-token-value"}
```

**Notice:** Quyền: `Authenticated`. Lấy `token` từ response rồi gửi trong header `X-CSRF-TOKEN` khi thay đổi dữ liệu bằng HTTP.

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
{"displayName":"Nguyen Van A","preferredLanguage":"en","notificationsEnabled":false}
```

**Res 200**

```json
{
  "id": "96f2b5ab-58ef-473e-a86d-61ba24d9b811", "displayName": "Nguyen Van A",
  "email": "passenger@example.test", "emailVerified": true, "avatarUrl": null, "status": "Active",
  "roles": ["Passenger"], "permissions": ["transit.read.public","favorites.manage.own"],
  "preferredLanguage": "en", "notificationsEnabled": false
}
```

**Notice:** Đã triển khai, quyền `Authenticated/own`; cookie và `X-CSRF-TOKEN`
bắt buộc, không yêu cầu permission profile riêng. Chỉ sửa hồ sơ của chính mình.
Các trường tùy chọn: `displayName` (1–150 ký tự), `avatarUrl` (HTTPS, tối đa 1024
ký tự; chuỗi rỗng/whitespace xóa avatar), `preferredLanguage` (1–10 ký tự),
`notificationsEnabled` (boolean, gửi false để tắt). Các trường bị bỏ qua hoặc
null giữ nguyên; cần ít nhất một trường khác null. Chuỗi được trim trước khi lưu.
Request lỗi không lưu một phần thay đổi. Chỉ gửi preferences vẫn cập nhật được;
profile Passenger thiếu sẽ được tạo với các giá trị còn lại mặc định.
Không thể thay đổi email, trạng thái tài khoản, role hoặc permission bằng API này.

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

**Notice:** Quyền: `users.roles.manage`; cookie và `X-CSRF-TOKEN` bắt buộc. Status Active/Disabled và reason 1–500 ký tự. Disable thu hồi session; giữ ít nhất một SuperAdmin hoạt động và ghi audit cùng transaction.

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

**Params:** query `{"page":1,"pageSize":20}`. Page từ 1 đến 21474836, pageSize 1–100; mặc định 1 và 20.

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

TransitNetwork đã triển khai đủ 19 endpoint liệt kê ở trên. Bốn API đọc public
chỉ trả tuyến/pattern `Published` và trạm `Active`; API quản trị yêu cầu cookie
session cùng quyền `network.manage`. Mọi mutation quản trị bắt buộc `X-CSRF-TOKEN`.

- Các danh sách trả `items` và `pagination`; `page >= 1`, `pageSize` từ 1–100 (mặc định 20), `q` tối đa 256 ký tự. Tìm tuyến hỗ trợ mã/tên tuyến và mã/tên trạm thuộc pattern công bố.
- Tìm trạm gần yêu cầu `lat`/`lon` đi cùng nhau; bán kính mặc định 1500 m, từ 1–10000 m. Lọc khoảng cách cầu và sắp xếp gần nhất trước phân trang, không dùng dịch vụ geocoding.
- PATCH chỉ sửa trường được gửi; body phải là object không rỗng, không chứa trường lạ hoặc trùng. `description`, `color`, `address`, `geometry` có thể dùng `null` để xóa. Tọa độ trạm được lưu với 7 chữ số thập phân.
- Tạo route/pattern bắt đầu ở `Draft`. Pattern mới tự tăng `version` theo cặp `routeId`/`patternCode`; hướng là chuỗi `Outbound`, `Inbound` hoặc `Loop`. Geometry là object GeoJSON `LineString`/`MultiLineString`, có thể thiếu để ETA dùng lịch dự kiến.
- Thay danh sách trạm thực hiện trong transaction, yêu cầu sequence dương duy nhất và distanceMeters không âm, không giảm. Publish pattern cần ít nhất hai trạm Active; publish route cần pattern Published hợp lệ. Thiếu dữ liệu nghiệp vụ trả 422.
- Pattern Published/Archived hoặc đã được chuyến/lịch công bố tham chiếu không được PATCH/thay trạm (409); tạo phiên bản mới để thay đổi lộ trình. Không đổi tọa độ trạm đang được các pattern này tham chiếu. Metadata/trạng thái trạm vẫn có thể cập nhật.
- Publish lặp lại giữ nguyên trạng thái và thời điểm công bố. `Idempotency-Key` là header tùy chọn, 1–100 ký tự; thao tác publish an toàn khi retry theo trạng thái tài nguyên, không có kho replay response theo khóa.
- Route detail chứa pattern/trạm lồng nhau và alert Published đang trong thời gian hiệu lực (tuyến, trạm hoặc chuyến liên quan). Quản trị alert dùng module Service Alert ở dưới.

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

**Notice:** Quyền: `Public`.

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

**Notice:** Quyền: `network.manage`.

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

**Notice:** Quyền: `network.manage`.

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

**Notice:** Quyền: `network.manage`.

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

**Notice:** Quyền: `network.manage`. Thay toàn bộ danh sách trạm theo thứ tự sequence.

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

**Notice:** Quyền: `network.manage`. Kiểm tra dữ liệu trước khi công bố; giữ nguyên snapshot của chuyến lịch sử. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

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

**Notice:** Quyền: `network.manage`. Kiểm tra dữ liệu trước khi công bố; giữ nguyên snapshot của chuyến lịch sử. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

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

**Notice:** Quyền: `fleet.read (GET); fleet.manage (writes)`.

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

**Notice:** Quyền: `fleet.read (GET); fleet.manage (writes)`.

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

**Notice:** Quyền: `fleet.read (GET); fleet.manage (writes)`. API đề xuất.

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

**Notice:** Quyền: `fleet.read (GET); fleet.manage (writes)`. Chỉ gửi trường cần đổi.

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

**Notice:** Quyền: `fleet.read (GET); fleet.manage (writes)`.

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

**Notice:** Quyền: `fleet.read (GET); fleet.manage (writes)`.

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

**Notice:** Quyền: `fleet.read (GET); fleet.manage (writes)`. API đề xuất.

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

**Notice:** Quyền: `fleet.read (GET); fleet.manage (writes)`. Chỉ gửi trường cần đổi.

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

**Notice:** Quyền: `operations.read`. API đề xuất.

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

**Notice:** Quyền: `operations.read`. API đề xuất.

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

**Notice:** Quyền: `operations.read`.

<a id="module-trackingeta"></a>

## TrackingETA — GPS và ETA

GPS REST ingestion/snapshot và backend SignalR đã triển khai. Hợp đồng GPS nằm
trong mục này; subscription, outbox và giới hạn realtime nằm ở mục [SignalR](#signalr).
REST arrivals, lưu ArrivalPredictions và event ETA đã triển khai; frontend realtime là mốc tiếp theo.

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
      "vehicleId": 201, "tripId": 5001, "latitude": 10.7769, "longitude": 106.7009, "accuracyMeters": 8.5,
      "headingDegrees": 90, "speedKmh": 25, "sequence": 152,
      "capturedAtUtc": "2026-10-26T03:59:55Z", "receivedAtUtc": "2026-10-26T03:59:56Z",
      "freshness": "Live", "version": 55, "isUsableForEta": true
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
  "stopId": 101, "snapshotAtUtc": "2026-10-26T01:20:00Z",
  "arrivals": [
    {
      "tripId": 5001, "stopId": 101, "scheduledArrivalAtUtc": "2026-10-26T01:25:00Z",
      "predictedArrivalAtUtc": "2026-10-26T01:23:00Z", "calculatedAtUtc": "2026-10-26T01:20:00Z", "source": "GpsEstimate", "confidence": null,
      "status": "Live"
    }
  ]
}
```

**Notice:** Đã triển khai REST; quyền `Public`, response `Cache-Control: no-store`.
Chỉ trạm Active thuộc route/pattern Published; ID không hợp lệ trả 400
`INVALID_STOP_ID`, trạm không công khai hoặc không tồn tại trả 404 `STOP_NOT_FOUND`.
Trạm công khai chưa có chuyến phù hợp trả `arrivals: []`.

Giờ đến dùng `TripInstance.StopTimesSnapshotJson`, không đọc lại giờ trong
TripPlan. `arrivalSeconds`/`departureSeconds` tính từ nửa đêm ServiceDate tại
`Tracking.ServiceTimeZoneId` (mặc định `Asia/Ho_Chi_Minh`), hỗ trợ giá trị trên
86400 cho chuyến qua ngày. Snapshot của từng occurrence phải chứa giờ chạy của
chính occurrence đó. Các chuyến phải được Operations/Scheduling tạo sẵn;
endpoint không tự sinh TripInstance từ TripPlan.

REST và pipeline lưu ETA dùng chung cách tính từ khoảng cách dọc GeoJSON LineString, tốc độ GPS đo được
và thời gian dừng tại các trạm trung gian theo snapshot. Yêu cầu chuyến InProgress,
đúng một phân công Accepted hiện hành, xe InService và latest khớp chính xác
sample có `isUsableForEta=true`. Kiểm lại accuracy, tuổi captured/received,
ServiceArea và vị trí trên tuyến. GPS tại giao cắt/tuyến vòng không xác định được
tiến độ, geometry thiếu/lỗi hoặc thứ tự trạm không khớp snapshot sẽ dùng fallback.
Không dùng khoảng cách đường chim bay đến trạm làm khoảng cách hành trình.

| Status | Ý nghĩa |
|---|---|
| `Live` | Dự đoán từ GPS còn trong ngưỡng Live |
| `Stale` | Dự đoán dùng GPS đã Stale nhưng chưa Offline; không quảng bá là Live |
| `ScheduledOnly` | Có giờ theo lịch trong tương lai; predictedArrivalAtUtc/calculatedAtUtc null, source Schedule |
| `Unavailable` | Chuyến còn hoạt động nhưng không đủ dữ liệu tin cậy hoặc lịch đã qua; prediction/source null |

Không dự đoán bằng tốc độ giả khi xe đứng yên hoặc thiếu speed. `confidence`
luôn null vì chưa có mô hình hiệu chỉnh độ tin cậy. Không đẩy dự đoán đã qua
thành giờ hiện tại. Không trả chuyến Completed/Cancelled/Aborted; bỏ trạm xe đã
đi qua khi xác định được tiến độ. Với trạm lặp lại, mỗi trip/stop chỉ trả lần đến
kế tiếp phù hợp. Sắp xếp theo prediction, sau đó schedule và tripId.

Cấu hình mặc định thêm trong `Tracking`: `ArrivalHorizonMinutes=120`,
`EtaMaxDistanceFromRouteMeters=100`, `EtaMinSpeedKmh=3`. Dự đoán và lịch tương lai
nằm trong horizon; chuyến đang chạy quá lịch có thể trả Unavailable. Giờ địa phương
không tồn tại hoặc mơ hồ do DST không được tự suy đoán.

GET arrivals chỉ đọc database. Pipeline GPS lưu ArrivalPredictions và outbox
ArrivalPredictionsUpdated cùng transaction với sample/latest/outbox GPS. Nếu
prediction hoặc outbox lỗi thì toàn bộ lần gửi GPS rollback. GET dùng calculatedAtUtc
đã commit khi prediction vẫn khớp, đồng thời kiểm lại thời gian/chất lượng để không
kéo dài Live khi worker chưa cập nhật kịp.

ArrivalPredictionWorker tự refresh khi thiếu GPS mới, phân công hết hạn/thay đổi,
xe đổi trạng thái hoặc chuyến tạm dừng/kết thúc. Cấu hình trong Tracking:
`EtaRefreshIntervalSeconds=2`, `EtaRefreshBatchSize=32`. Đây là chu kỳ mỗi batch;
độ trễ cập nhật toàn bộ chuyến phụ thuộc số batch, thời gian database và retry.
Worker dùng scope riêng từng chuyến, bỏ qua chuyến đang bị khóa và tiếp tục batch
khác nếu một chuyến lỗi. Snapshot không đổi không phát event hoặc tăng revision.
Row của stop bị loại khỏi snapshot được giữ Unavailable với prediction null để
bảo toàn version; không tiếp tục hiển thị như một lần đến đang chờ.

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

**Notice:** Quyền: `location.publish.assigned + ownership`, cookie và `X-CSRF-TOKEN`. Yêu cầu Driver Active, chuyến InProgress, phân công Accepted hiện hành và xe InService. Accuracy/heading/speed có thể thiếu hoặc null. Từ chối GPS sai, quá cũ hoặc sequence không tăng. Lưu sample/latest/prediction và hai loại outbox GPS/ETA cùng transaction; worker phát VehicleLocationUpdated và ArrivalPredictionsUpdated sau commit tới các subscriber được phép.

**Lỗi xác thực/phân quyền:** 401/403 từ middleware có thể không có body. Nếu handler/service kiểm lại quyền và trả lỗi, body dùng Problem Details với `code`/`detail`/`traceId`. Không bắt buộc parse JSON cho mọi response 401/403.

### Cấu hình và chất lượng GPS

Các giá trị mặc định thuộc section `Tracking`: `GpsIntervalSeconds=5`,
`MaxSampleAgeSeconds=60`, `MaxFutureSkewSeconds=5`, `MaxAccuracyMeters=50`,
`MaxPlausibleSpeedKmh=180`. `ServiceArea` là giới hạn tọa độ tùy chọn.
Timestamp phải có timezone/offset; response chuẩn hóa UTC. Sequence tăng theo
chuyến, version tăng theo xe; đổi chuyến không cho phép timestamp lùi.

GPS thiếu accuracy, accuracy quá ngưỡng, tốc độ hoặc bước nhảy bất hợp lý,
hay ngoài ServiceArea vẫn có thể được lưu với `isUsableForEta=false`.
Freshness lấy tuổi lớn hơn của capturedAtUtc và receivedAtUtc:
`Live` đến 20 giây, `Stale` đến 60 giây, sau đó `Offline`, theo
`StaleAfterSeconds` và `OfflineAfterSeconds`. Freshness và chất lượng GPS
là hai điều kiện độc lập.

<a id="module-passengerexperience"></a>

## PassengerExperience — Hành trình, yêu thích và thông báo

- [GET /api/v1/journeys](#getapiv1journeys)
- [GET /api/v1/me/favorites](#getapiv1mefavorites)
- [POST /api/v1/me/favorites](#postapiv1mefavorites)
- [DELETE /api/v1/me/favorites/{id}](#deleteapiv1mefavoritesid)
- [GET /api/v1/me/subscriptions](#getapiv1mesubscriptions)
- [POST /api/v1/me/subscriptions](#postapiv1mesubscriptions)
- [PUT /api/v1/me/subscriptions/{id}](#putapiv1mesubscriptionsid)
- [DELETE /api/v1/me/subscriptions/{id}](#deleteapiv1mesubscriptionsid)

PassengerExperience có API hành trình công khai và 7 endpoint cá nhân dưới `/me`.
Với các endpoint `/me`, cookie session hợp lệ là bắt buộc;
userId lấy từ session, không nhận userId do client chỉ định. POST/PUT/DELETE bắt
buộc `X-CSRF-TOKEN`; mọi response có `Cache-Control: no-store`.

- GET `/me` có phân trang: page từ 1 đến 21474836; pageSize từ 1–100, mặc định 20. Chỉ trả dữ liệu của chính mình; sửa/xóa ID của người khác trả 404.
- Favorite chọn đúng một ID dương, khớp type Route/Stop. Tạo mới chỉ nhận route Published hoặc stop Active; trùng favorite trả 409.
- Subscription bắt buộc subscriptionType, channel và isEnabled (kể cả false), cùng đúng một target. PUT thay toàn bộ target/type/channel/isEnabled nhưng giữ ID và createdAtUtc. Trùng cặp target/type/channel của cùng user trả 409; kiểm tra và ghi được tuần tự hóa theo user trong transaction.
- Owner vẫn có thể tắt subscription hiện có khi target bị ẩn; tạo mới, đổi target hoặc bật lại yêu cầu target công khai. Loại đăng ký gồm Delay/ServiceChange/ApproachingStop; kênh cấu hình gồm InApp/WebPush/Email theo schema hiện có.
- InApp đã có dispatcher qua SignalR: nhận trên các kết nối đang đăng nhập đúng owner, không cần SubscribeRoute/SubscribeTrip. Email/WebPush hiện chỉ lưu cấu hình, chưa có sender. Xem policy và cách nhận ở mục SignalR.

<a id="getapiv1journeys"></a>

### GET `/api/v1/journeys`

**Quyền:** Public; không cần cookie hoặc CSRF. Không lưu tọa độ tìm kiếm vào database.

**Params:** query:

| Tên | Bắt buộc | Giá trị |
| --- | --- | --- |
| `fromLat`, `fromLon` | Có | Tọa độ xuất phát; latitude −90…90, longitude −180…180 |
| `toLat`, `toLon` | Có | Tọa độ đích, cùng giới hạn |
| `departAtUtc` | Không | ISO 8601, ví dụ `2026-11-30T01:00:00Z`; mặc định hiện tại, tối đa 24 giờ tới. Cho phép lệch đồng hồ tối đa một phút về trước và đưa về hiện tại |
| `walkRadiusMeters` | Không | 1–3000, mặc định 1000; bán kính tìm trạm ở mỗi đầu |
| `maxTransfers` | Không | 0 hoặc 1, mặc định 1 |
| `limit` | Không | 1–10, mặc định 5 |

```http
GET /api/v1/journeys?fromLat=10&fromLon=106&toLat=10&toLon=106.02&maxTransfers=1&limit=5
```

**Res 200:** `JourneySearchResponse` trong OpenAPI. `snapshotAtUtc` là thời điểm tính;
`departureAtUtc` được làm tròn lên giây; `searchUntilUtc` là sáu giờ sau thời điểm khởi hành.
`journeys` được sắp theo giờ đến đích sớm nhất, sau đó ít chuyển tuyến, ít thời gian đi bộ;
các phương án bằng nhau được sắp ổn định theo chuyến và thứ tự trạm.

Mỗi phương án có giờ khởi hành/đến đích, `durationSeconds`, `walkingSeconds`,
`waitingSeconds`, `ridingSeconds`, `walkingDistanceMeters`, `transfers` và `legs`:

- `Walk`: tọa độ đầu/cuối, trạm liên quan, khoảng cách và thời gian ước tính.
- `Wait`: trạm chờ và thời gian chờ trước chuyến. Thời gian chờ chuyển tuyến gồm khoảng đệm.
- `Bus`: tuyến, hướng, headsign, `tripId`, `routePatternId`, trạm lên/xuống cùng
  `fromSequence`/`toSequence`, giờ lên/xuống, `timeSource` và `calculatedAtUtc`.

**Quy tắc và giới hạn:**

- Chỉ dùng tuyến/pattern Published, trạm Active và TripInstance ở Planned, Ready hoặc
  InProgress. Bỏ qua Paused, Cancelled, Completed, Aborted. Phải có TripInstance đã được
  tạo; API không tự sinh chuyến từ TripPlan. Snapshot giờ qua trạm phải hợp lệ và khớp
  pattern; dùng service date/múi giờ dịch vụ, hỗ trợ giờ sau 24:00 và trạm lặp theo sequence.
- Đi bộ phải kịp giờ lên xe. Chuyển tuyến tại cùng trạm hoặc trạm khác trong tối đa
  `min(300, walkRadiusMeters)` mét, cộng tối thiểu 120 giây đệm sau khi đi bộ. Tối đa hai
  chặng xe và luôn xuống sau trạm lên theo chiều chuyến.
- `timeSource=GpsEstimate` chỉ khi cả hai đầu chặng xe có ETA Live từ bộ tính ETA hiện
  tại. Khi đã có ETA Live phía trước nhưng trạm sau vượt phạm vi dự báo, tiếp tục dùng
  thời lượng theo lịch với độ lệch GPS gần nhất và đánh dấu `GpsAdjustedSchedule`.
  Các trường hợp còn lại dùng `Schedule`; GPS Stale/Offline hoặc không đáng tin cậy
  không được trình bày như Live. GPS cho stopId lặp không được ghép tùy ý vào sequence.
  Giờ dự báo được làm tròn lên giây. Client cần tìm lại hành trình để cập nhật ETA.
- `walkingEstimate=StraightLineAt1.3MetersPerSecond`: khoảng cách cầu giữa hai tọa độ,
  tốc độ 1,3 m/s; **chưa phải chỉ đường đi bộ theo đường thực tế**, chưa xét cầu, hàng rào,
  lối sang đường hoặc khả năng tiếp cận. Không gọi geocoding/routing provider. Đây là
  các gợi ý trong phạm vi tìm kiếm, không cam kết tối ưu trên toàn mạng giao thông.
- Chưa diễn giải nội dung Service Alert thành ràng buộc đóng trạm/đổi tuyến. Trạng thái
  trạm và chuyến cần được cập nhật đúng để loại khỏi kết quả.
- Không có kết quả vẫn trả 200 với `journeys=[]`, `emptyReason` là `NO_ORIGIN_STOPS`,
  `NO_DESTINATION_STOPS` hoặc `NO_SERVICE`. Khi có kết quả, `emptyReason=null`.
- 400: `INVALID_JOURNEY_REQUEST` cho giá trị sai; lỗi query binding dùng `INVALID_REQUEST`.
  422: `JOURNEY_SEARCH_TOO_BROAD` nếu quá 50.000 bản ghi pattern-stop công khai,
  5.000 chuyến ứng viên hoặc 500.000 bước xét ứng viên; không trả danh sách bị cắt ngầm.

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

**Notice:** Quyền: `Authenticated/own`. POST tạo mới; PUT sửa bản ghi của mình; InApp có dispatcher; Email/WebPush hiện chỉ lưu cấu hình.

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

**Notice:** Quyền: `Authenticated/own`. POST tạo mới; PUT sửa bản ghi của mình; InApp có dispatcher; Email/WebPush hiện chỉ lưu cấu hình.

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

**Notice:** Quyền: `Authenticated/own`. POST tạo mới; PUT sửa bản ghi của mình; InApp có dispatcher; Email/WebPush hiện chỉ lưu cấu hình.

<a id="deleteapiv1mesubscriptionsid"></a>

### DELETE `/api/v1/me/subscriptions/{id}`

**Params:** path `{"id":1}`

**Req:** Không có body.

**Res 204:** Không có body.

**Notice:** Quyền: `Authenticated/own`. POST tạo mới; PUT sửa bản ghi của mình; InApp có dispatcher; Email/WebPush hiện chỉ lưu cấu hình.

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

Service Alert đã triển khai 7 endpoint đầu tiên của nhóm này; các API báo cáo,
CSV và truy vấn audit bên dưới vẫn là thiết kế. Public GET chỉ trả alert Published
có `startsAtUtc <= now < endsAtUtc` và target đang công khai. Admin yêu cầu
`alerts.manage`; mọi mutation bắt buộc cookie và `X-CSRF-TOKEN`.

- GET public hỗ trợ routeId và phân trang; routeId phải là tuyến Published. Kết quả gồm alert của tuyến, trạm thuộc pattern Published và chuyến trên pattern Published của tuyến đó. Không lọt alert của route/pattern nháp; stop alert độc lập yêu cầu stop Active.
- GET admin hỗ trợ q theo title/body (tối đa 256 ký tự), status và phân trang. Body trả tripId, không trả tên cột nội bộ TripInstanceId. Timestamp trả UTC với hậu tố Z.
- Create luôn tạo Draft và cần đúng một routeId/stopId/tripId tồn tại. Title 1–200 ký tự; body không rỗng, tối đa 65535 byte UTF-8. Thời gian bắt buộc có Z/offset, chuẩn hóa độ chính xác microsecond và endsAtUtc phải sau startsAtUtc.
- PATCH giữ nguyên trường bỏ qua; không cho trường lạ/trùng/body rỗng. Đổi target cần gửi null cho target cũ cùng ID mới để vẫn có đúng một target. Draft và Published có thể sửa; Ended/Cancelled trả 409.
- Publish yêu cầu Draft, target công khai và chưa hết thời gian hiệu lực. Có thể publish trước giờ bắt đầu, nhưng public chưa hiển thị cho đến startsAtUtc. Target chưa sẵn sàng hoặc alert hết hạn trả 422.
- End chỉ áp dụng cho Published, reason bắt buộc 1–500 ký tự. Ended không còn được hiển thị và không thể publish lại. Retry publish/end giữ trạng thái và timestamp, không tạo audit lặp. Idempotency-Key tùy chọn, 1–100 ký tự; không có kho replay response theo khóa.
- Create/PATCH/publish/end lưu audit trước/sau cùng transaction; reason kết thúc được lưu trong audit. GET public/route detail đọc trạng thái hiện hành. ServiceAlertChanged và thông báo InApp ServiceChange phát từ outbox sau commit; worker tạo revision khi đến giờ bắt đầu/hết hiệu lực hoặc phạm vi công khai thay đổi.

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

**Notice:** Quyền: `alerts.manage`.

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

**Notice:** Quyền: `alerts.manage`. Kiểm tra dữ liệu trước khi công bố; giữ nguyên snapshot của chuyến lịch sử. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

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

**Notice:** Quyền: `alerts.manage`. Header ví dụ: Idempotency-Key: req-001; retry cùng lệnh dùng lại khóa.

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

**Notice:** Quyền: `reports.read`.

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

**Notice:** Quyền: `reports.read`.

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

**Notice:** Quyền: `reports.read`.

<a id="getapiv1adminreportsexport"></a>

### GET `/api/v1/admin/reports/export`

**Params:** query `{"report":"trips","fromDate":"2026-10-01","toDate":"2026-10-26","routeId":1}`

**Req:** Không có body.

**Res 200:** `text/csv`; cột dưới đây minh họa, cấu trúc CSV chưa chốt.

```csv
serviceDate,completedTrips,cancelledTrips
2026-10-26,120,3
```

**Notice:** Quyền: `reports.read`. Trả CSV với cùng bộ lọc và quyền như báo cáo.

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

Hub: `/hubs/tracking`. Backend đã triển khai ba client method và phát
VehicleLocationUpdated, ArrivalPredictionsUpdated, ServiceAlertChanged và PassengerNotification.
Dùng cookie session, kiểm quyền tài nguyên và rà quyền trên kết nối
đang mở. TripStatusChanged vẫn là hợp đồng cho module Operations.

| Method / event | Ví dụ params / payload | Notice |
|---|---|---|
| `SubscribeRoute` | `1` (`routeId`) | Route Published hoặc operations.read/network.manage |
| `SubscribeTrip` | `5001` (`tripId`) | Public route/pattern hoặc operations.read/trip.read.assigned đúng phân công |
| `PublishLocation` | `5001` (`tripId`), `{"latitude":10.7769,"longitude":106.7009,"accuracyMeters":8.5,"headingDegrees":90,"speedKmh":25,"capturedAtUtc":"2026-10-27T01:15:05Z","sequence":152}` (`sample`) | Tài xế được giao, validation như REST; trả LocationAccepted |
| `VehicleLocationUpdated` | `{"vehicleId":201,"tripId":5001,"latitude":10.7769,"longitude":106.7009,"headingDegrees":90,"capturedAtUtc":"2026-10-27T01:15:05Z","freshness":"Live"}` | Server → client |
| `TripStatusChanged` | `{"tripId":5001,"oldStatus":"Ready","newStatus":"InProgress"}` | Server → client |
| `ArrivalPredictionsUpdated` | `{"tripId":5001,"generatedAtUtc":"2026-10-27T01:15:05Z","predictions":[{"tripId":5001,"stopId":101,"scheduledArrivalAtUtc":"2026-10-27T01:25:00Z","predictedArrivalAtUtc":"2026-10-27T01:23:00Z","calculatedAtUtc":"2026-10-27T01:15:05Z","source":"GpsEstimate","confidence":null,"status":"Live"}]}` | Server → client; snapshot đầy đủ cho một trip |
| `ServiceAlertChanged` | `{"alertId":701,"status":"Published","severity":"Warning","routeId":1,"stopId":null,"tripId":null,"isActive":true,"startsAtUtc":"2026-10-27T01:00:00Z","endsAtUtc":"2026-10-27T06:00:00Z","title":"Route disruption"}` | Server → client; version tăng theo alert |
| `PassengerNotification` | `{"subscriptionId":61,"subscriptionType":"ServiceChange","channel":"InApp","subscriptionRouteId":1,"subscriptionStopId":null,"routeId":1,"stopId":null,"tripId":null,"alertId":701,"isActive":true,"title":"Route disruption","sourceEventId":"evt-alert-701","sourceVersion":2,"expiresAtUtc":"2026-10-27T01:05:00Z"}` | Server → các kết nối đăng nhập đúng owner; version tăng theo subscription |

Các event server bọc payload: `{eventId, entityId, version, occurredAtUtc, payload}`;
VehicleLocationUpdated còn có routeId và payload snapshot đầy đủ, gồm sequence,
receivedAtUtc, accuracyMeters và isUsableForEta. Retry giữ eventId/version; client
bỏ trùng và bỏ version cũ. Reconnect → subscribe lại và GET snapshot REST. Mất
kết nối không tự kết thúc chuyến. Worker/registry hiện chỉ hỗ trợ một API instance;
chưa có backplane để phát đồng bộ giữa nhiều instance.

Cấu hình mặc định trong `Tracking`: `OutboxPollIntervalMilliseconds=500`,
`OutboxBatchSize=32`, `OutboxMaxAttempts=10`, `OutboxSendTimeoutSeconds=5`,
`ConnectionRevalidationSeconds=2`, `MaxSubscriptionsPerConnection=64`.
Giới hạn mỗi message là 32 KiB. Quyền và session được kiểm lại khi subscribe,
publish và trong worker; việc thu hồi trên kết nối đang mở có độ trễ theo
chu kỳ revalidation. Event hết số lần retry cần được kiểm tra thủ công.
Đánh dấu processed không bảo đảm client đã nhận; snapshot lỗi thời có thể được
retire mà không gửi. REST snapshot là bước phục hồi.

ArrivalPredictionsUpdated có envelope `{eventId, entityId, version, occurredAtUtc,
payload}`. entityId là tripId dạng chuỗi; version tăng theo stream ETA của từng
trip, độc lập với version GPS/TripStatusChanged. Payload.predictions chứa các
Arrival theo schema REST và là snapshot đầy đủ: client thay toàn bộ dự đoán của
trip bằng mảng này; `[]` xóa dự đoán của chuyến đã kết thúc hoặc hết kết quả phù hợp.
Bỏ trùng/cũ theo event type + entityId + version, không chỉ theo ID chung giữa
các loại event. Server chỉ gửi snapshot ETA hiện hành còn khớp dữ liệu và chất
lượng/thời gian; bản cũ bị thay thế hoặc Live đã hết hạn sẽ được bỏ qua. Retry
của snapshot còn hợp lệ giữ nguyên eventId/version.

Public route/trip subscriptions nhận ETA của route/pattern Published, kể cả
snapshot rỗng để xóa sau khi hoàn tất chuyến. Resource private yêu cầu quyền nội
bộ hoặc quyền đọc trip được phân công; kiểm lại trước mỗi lần phát. Reconnect
phải subscribe lại và GET `/api/v1/stops/{stopId}/arrivals` cho các trạm đang xem.
Nếu nạp REST song song với event, buffer event trong lúc nạp và đối chiếu
snapshotAtUtc/occurredAtUtc để tránh ghi đè snapshot mới bằng event đã gửi trước đó.

### Service Alert realtime và thông báo InApp

ServiceAlertChanged được lưu cùng transaction với mutation và audit; không phát
trực tiếp từ endpoint. Worker rà alert theo batch/cursor để phát khi đến giờ bắt
đầu, hết hiệu lực hoặc target không còn công khai. Revision tăng theo từng alert;
PATCH body hoặc scope thay đổi cũng tạo revision. Route/trip subscribe trùng chỉ
nhận một event trên một kết nối. Khi đổi target, audience cũ nhận tombstone chỉ
để xóa alertId: isActive=false, title rỗng, routeId/stopId/tripId đều null. Trạng
thái có thể vẫn là Published khi tự hết thời gian; client dùng isActive để xóa.
Snapshot/routing history nội bộ không được gửi ra client. Retry giữ eventId/version;
client bỏ event cũ/trùng. Subscribe mới hoặc reconnect cần GET /api/v1/alerts theo
scope hiện tại để phục hồi; không có replay lịch sử alert qua hub.

PassengerNotification chỉ gửi cho owner của subscription InApp. Mọi tab/kết nối
hub hợp lệ của owner đều nhận; không yêu cầu subscribe route/trip. Trước khi gửi,
worker kiểm lại session, tài khoản, channel/type/target của đăng ký, isEnabled,
notificationsEnabled và tính công khai của resource. Đăng ký bị xóa/sửa/tắt hoặc
source không còn phù hợp làm event pending bị retire, không gửi nội dung cũ.

Policy mặc định trong section `PassengerNotifications`:

| Setting | Default | Validation |
| --- | --- | --- |
| DelayThresholdSeconds | 120 | 1–86400 giây |
| ApproachingStopSeconds | 180 | 1–3600 giây |
| PendingLifetimeSeconds | 300 | 1–86400 giây |

Có thể cấu hình qua environment, ví dụ
`PassengerNotifications__DelayThresholdSeconds=120`; startup từ chối policy không
hợp lệ. Worker dùng batch/poll/retry/timeout của Tracking. Cursor giúp quét tiếp
các alert/trip; thời gian quét toàn bộ phụ thuộc số lượng dữ liệu. Batch pending
cá nhân luân phiên để các user offline không chặn user đang online.

- ServiceChange: thông báo thay đổi alert đang hiệu lực hoặc xóa alert cũ thuộc route/stop đăng ký. Nguồn là revision alert mới nhất còn phù hợp trong cửa sổ PendingLifetimeSeconds; không backfill thay đổi cũ hơn cửa sổ này.
- Delay: chuyến InProgress công khai có Live GpsEstimate, dự đoán chậm ít nhất DelayThresholdSeconds so với lịch snapshot. Route dùng trạm dự đoán sắp tới đầu tiên; stop dùng đúng trạm đã đăng ký.
- ApproachingStop: cùng yêu cầu GPS Live; ETA dương và không quá ApproachingStopSeconds. Không tạo notification từ GPS Stale/Offline, ScheduledOnly hoặc chuyến private. Notification là hint, client đọc REST arrivals để lấy ETA hiện hành.
- Chống trùng bền qua restart: một Delay/ApproachingStop cho mỗi subscription/type/trip/stop; ServiceChange một lần cho mỗi subscription/alert revision. Không xóa các row outbox deduplication trong vòng đời source khi chưa có cơ chế retention thay thế.
- Không có kết nối owner thì giữ pending đến expiresAtUtc, không tăng attempts vì offline. ApproachingStop hết hạn chậm nhất ở thời điểm dự đoán lúc tạo. Hết TTL thì retire. Lỗi thật có retry giới hạn như Tracking; event gửi lại giữ ID/version để client bỏ trùng.

Đánh dấu processed chỉ xác nhận gửi tới SignalR, không xác nhận client đã nhận/đọc.
Chưa có hộp thư/lịch sử, read receipt, sender Email/WebPush hoặc fan-out nhiều API
instance. Không trả userId/email/session key trong payload notification.
