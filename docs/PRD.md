# PRODUCT REQUIREMENTS DOCUMENT (PRD)
# XIANGQI SOCIAL – NỀN TẢNG CỜ TƯỚNG TRỰC TUYẾN

| Thông tin | Nội dung |
|---|---|
| Tên dự án | Xiangqi Social |
| Loại sản phẩm | Nền tảng cờ tướng trực tuyến |
| Phiên bản tài liệu | 1.0 |
| Phiên bản sản phẩm | MVP v1.0 |
| Nền tảng | Responsive Web |
| Đối tượng sử dụng | Người chơi cờ tướng |
| Trạng thái tài liệu | Bản đặc tả đề xuất |
| Ngày cập nhật | 24/11/2026 |

---

# 1. GIỚI THIỆU SẢN PHẨM

## 1.1. Tổng quan

Xiangqi Social là nền tảng chơi cờ tướng trực tuyến, kết hợp các tính năng thi đấu cạnh tranh và giao lưu cộng đồng.

Người dùng có thể tạo tài khoản, tìm kiếm đối thủ, tham gia các trận đấu 1v1, tạo phòng riêng để chơi với bạn bè và trò chuyện bằng giọng nói trong thời gian thực.

Bên cạnh trải nghiệm chơi cờ, nền tảng cung cấp hệ thống xếp hạng Elo, hồ sơ người chơi, lịch sử thi đấu và bảng xếp hạng nhằm tạo động lực luyện tập và cạnh tranh.

## 1.2. Vấn đề cần giải quyết

Các nền tảng chơi cờ trực tuyến thông thường chủ yếu tập trung vào chức năng chơi cờ. Trải nghiệm giao tiếp và kết nối giữa người chơi chưa thực sự được tích hợp sâu vào hoạt động thi đấu.

Một số vấn đề sản phẩm hướng đến giải quyết:

- Người chơi thiếu cảm giác tương tác trực tiếp khi thi đấu trực tuyến.
- Việc giao lưu với đối thủ thường bị giới hạn ở tin nhắn hoặc không có.
- Người chơi khó duy trì mối quan hệ với những đối thủ đã từng thi đấu.
- Cần có môi trường thi đấu với hệ thống xếp hạng và thành tích rõ ràng.
- Người mới chơi cần một nơi vừa có thể luyện tập vừa có thể kết nối với cộng đồng.

## 1.3. Tầm nhìn sản phẩm

Trở thành một nền tảng cờ tướng trực tuyến kết hợp thi đấu và giao lưu, nơi người chơi có thể tìm đối thủ, trò chuyện, kết bạn và phát triển trình độ.

## 1.4. Giá trị cốt lõi

| Giá trị | Mô tả |
|---|---|
| Competitive | Cung cấp môi trường thi đấu với Elo, xếp hạng và lịch sử trận đấu |
| Social | Kết nối người chơi thông qua phòng riêng, bạn bè và hoạt động cộng đồng |
| Real-time | Đồng bộ nước đi và hỗ trợ voice chat trong trận đấu |
| Accessible | Trải nghiệm trên máy tính, tablet và điện thoại |

---

# 2. MỤC TIÊU SẢN PHẨM

## 2.1. Mục tiêu chính

1. Cho phép hai người chơi có thể thi đấu cờ tướng trực tuyến trên hai thiết bị khác nhau.
2. Đồng bộ trạng thái bàn cờ và nước đi theo thời gian thực.
3. Cho phép người chơi giao tiếp bằng giọng nói trong khi thi đấu.
4. Xây dựng hệ thống tài khoản và hồ sơ người chơi.
5. Hỗ trợ thi đấu xếp hạng và chế độ chơi thông thường.
6. Tạo nền tảng để phát triển cộng đồng người chơi cờ tướng.

## 2.2. Mục tiêu MVP

MVP cần chứng minh được ba giá trị cốt lõi:

- **Chơi được:** Hai người có thể hoàn thành một trận cờ tướng trực tuyến.
- **Giao tiếp được:** Hai người có thể nghe và nói với nhau trong trận.
- **Cạnh tranh được:** Kết quả trận đấu được lưu và Elo được cập nhật chính xác.

## 2.3. Chỉ số đánh giá sản phẩm

| Chỉ số | Mục tiêu ban đầu |
|---|---|
| Tỷ lệ ghép trận thành công | Từ 90% trở lên trong môi trường thử nghiệm có đủ người chơi |
| Tỷ lệ trận đấu hoàn thành | Từ 80% trở lên |
| Tỷ lệ kết nối voice thành công | Từ 95% trở lên trên môi trường hỗ trợ |
| Độ trễ đồng bộ nước đi | Mục tiêu dưới 500 ms trong điều kiện mạng thử nghiệm thông thường |
| Tỷ lệ khôi phục trận đấu | Từ 90% trở lên trong các bài kiểm thử reconnect |
| Tỷ lệ cập nhật kết quả chính xác | 100% trong các bài kiểm thử |
| Tỷ lệ người dùng quay lại | Theo dõi sau giai đoạn thử nghiệm |

Các chỉ số trên là mục tiêu nghiệm thu ban đầu, không phải số liệu hiện tại của sản phẩm.

---

# 3. ĐỐI TƯỢNG NGƯỜI DÙNG

## 3.1. Nhóm người dùng mục tiêu

| Nhóm | Đặc điểm | Nhu cầu |
|---|---|---|
| Người mới | Mới học hoặc chơi chưa tốt | Tìm đối thủ, luyện tập |
| Người chơi thường xuyên | Có kinh nghiệm chơi cờ | Tìm trận nhanh, giao lưu |
| Người chơi cạnh tranh | Quan tâm đến thành tích | Elo, bảng xếp hạng |
| Người chơi xã hội | Thích chơi cùng bạn bè | Tạo phòng, voice chat, kết bạn |

## 3.2. User Persona

### Persona 1 – Người chơi giải trí

- Muốn chơi cờ vào thời gian rảnh.
- Không quan tâm quá nhiều đến thứ hạng.
- Thích mời bạn bè vào chơi.
- Muốn có thể trò chuyện trong lúc thi đấu.

### Persona 2 – Người chơi cạnh tranh

- Muốn tìm đối thủ có trình độ tương đương.
- Quan tâm đến Elo và thành tích.
- Muốn theo dõi lịch sử các trận đã chơi.
- Muốn cải thiện kỹ năng chơi cờ.

### Persona 3 – Người mới

- Chưa thành thạo luật cờ.
- Muốn có giao diện dễ sử dụng.
- Muốn tìm hiểu cách chơi.
- Cần môi trường luyện tập ít áp lực.

---

# 4. PHẠM VI SẢN PHẨM

## 4.1. Phạm vi MVP v1.0

### P0 – Must Have

| ID | Nhóm | Chức năng |
|---|---|---|
| FR-001 | Authentication | Đăng ký tài khoản |
| FR-002 | Authentication | Đăng nhập |
| FR-003 | Authentication | Đăng xuất |
| FR-004 | Profile | Hồ sơ cá nhân cơ bản |
| FR-005 | Game | Hiển thị bàn cờ tướng |
| FR-006 | Game | Hiển thị và di chuyển quân cờ |
| FR-007 | Game | Kiểm tra luật cờ |
| FR-008 | Game | Chơi 1v1 trực tuyến |
| FR-009 | Game | Đồng bộ nước đi |
| FR-010 | Game | Đồng hồ thi đấu |
| FR-011 | Game | Xác định kết quả trận |
| FR-012 | Room | Tạo phòng riêng |
| FR-013 | Room | Tham gia phòng bằng mã |
| FR-014 | Matchmaking | Tìm đối thủ |
| FR-015 | Voice | Kết nối voice chat |
| FR-016 | Voice | Bật/tắt microphone |
| FR-017 | Voice | Mute đối thủ |
| FR-018 | System | Xử lý mất kết nối và reconnect |
| FR-019 | Ranking | Cập nhật Elo sau trận Ranked |
| FR-020 | History | Lưu lịch sử trận đấu |

### P1 – Should Have

| ID | Nhóm | Chức năng |
|---|---|---|
| FR-021 | Ranking | Bảng xếp hạng |
| FR-022 | Profile | Thống kê thắng, thua, hòa |
| FR-023 | Social | Tìm kiếm người chơi |
| FR-024 | Social | Gửi và nhận lời mời kết bạn |
| FR-025 | Game | Đề nghị hòa |
| FR-026 | Game | Đầu hàng |
| FR-027 | Game | Chơi lại |
| FR-028 | System | Báo cáo người chơi |
| FR-029 | History | Xem lại các nước đi |

### P2 – Future Development

| ID | Chức năng | Mô tả |
|---|---|---|
| FR-030 | Tournament | Tổ chức giải đấu |
| FR-031 | Club | Tạo câu lạc bộ |
| FR-032 | AI | AI phân tích thế cờ |
| FR-033 | AI | AI làm đối thủ luyện tập |
| FR-034 | Social | Chat văn bản cộng đồng |
| FR-035 | Voice | Voice chat nhóm |
| FR-036 | Spectator | Xem trận đấu trực tiếp |
| FR-037 | Achievement | Hệ thống huy hiệu và nhiệm vụ |

## 4.2. Ngoài phạm vi MVP

Những chức năng sau không được triển khai trong phiên bản đầu tiên:

- Giải đấu có nhiều vòng.
- Livestream trận đấu.
- AI phân tích và dự đoán nước đi.
- Hệ thống câu lạc bộ.
- Hệ thống chat cộng đồng quy mô lớn.
- Ghi âm và lưu trữ voice chat.
- Ứng dụng Android và iOS độc lập.

---

# 5. CẤU TRÚC WEBSITE VÀ ĐIỀU HƯỚNG

## 5.1. Sitemap

```text
Xiangqi Social
│
├── Home
│   ├── Giới thiệu sản phẩm
│   ├── Bắt đầu chơi
│   └── Đăng nhập / Đăng ký
│
├── Authentication
│   ├── Login
│   ├── Register
│   └── Forgot Password
│
├── Lobby
│   ├── Quick Match
│   ├── Ranked Match
│   ├── Casual Match
│   ├── Create Room
│   └── Join Room
│
├── Game Room
│   ├── Chessboard
│   ├── Player Information
│   ├── Game Clock
│   ├── Move History
│   ├── Voice Chat
│   └── Game Actions
│
├── Profile
│   ├── Player Information
│   ├── Elo Rating
│   ├── Statistics
│   └── Game History
│
├── Leaderboard
│   ├── Ranking List
│   └── Player Search
│
└── Friends
    ├── Friend List
    ├── Friend Requests
    └── Player Search
```

Forgot Password và Friends có thể nằm trong phạm vi mở rộng sau khi hoàn thiện các luồng P0.

## 5.2. Navigation chính

Thanh điều hướng chính:

| Mục | Chức năng |
|---|---|
| Home | Trang chủ |
| Play | Vào sảnh chơi |
| Leaderboard | Bảng xếp hạng |
| Friends | Bạn bè |
| Profile | Hồ sơ cá nhân |

Trên mobile, thanh điều hướng có thể chuyển thành menu thu gọn.

---

# 6. USER FLOW

## 6.1. Flow đăng ký và đăng nhập

```text
Truy cập website
       |
       v
  Trang đăng nhập
       |
       v
Chọn Đăng ký
       |
       v
Nhập thông tin
       |
       v
Kiểm tra dữ liệu
       |
       v
Tạo tài khoản thành công
       |
       v
Chuyển đến Lobby
```

### Điều kiện

- Email phải đúng định dạng.
- Email không được trùng tài khoản khác.
- Mật khẩu phải đáp ứng chính sách bảo mật.
- Mật khẩu được hash trước khi lưu vào database.
- Không hiển thị lỗi tiết lộ quá nhiều thông tin về tài khoản.

## 6.2. Flow tạo phòng riêng

```text
Lobby
  |
  v
Chọn Create Room
  |
  v
Chọn Casual Mode
  |
  v
Server tạo phòng
  |
  v
Hiển thị Room Code
  |
  v
Chờ người chơi thứ hai
  |
  v
Người chơi thứ hai tham gia
  |
  v
Hai người xác nhận sẵn sàng
  |
  v
Bắt đầu trận đấu
```

## 6.3. Flow ghép trận

```text
Lobby
  |
  v
Chọn Ranked / Casual
  |
  v
Chọn Find Match
  |
  v
Đưa vào hàng đợi
  |
  v
Server tìm đối thủ phù hợp
  |
  v
Tìm thấy đối thủ
  |
  v
Tạo phòng đấu
  |
  v
Hai người tham gia
  |
  v
Bắt đầu trận
```

Người chơi có thể hủy tìm trận trước khi trận đấu bắt đầu.

## 6.4. Flow trận đấu

```text
Game Room
   |
   v
Kiểm tra hai người chơi
   |
   v
Khởi tạo bàn cờ và đồng hồ
   |
   v
Bắt đầu trận
   |
   v
Người chơi thực hiện nước đi
   |
   v
Server kiểm tra nước đi
   |
   +---- Không hợp lệ
   |          |
   |          v
   |     Thông báo lỗi
   |          |
   |          v
   |     Tiếp tục lượt
   |
   +---- Hợp lệ
              |
              v
       Cập nhật bàn cờ
              |
              v
       Kiểm tra kết thúc
              |
       +------+------+
       |             |
   Chưa kết thúc   Đã kết thúc
       |             |
       v             v
  Đổi lượt      Xác định kết quả
                     |
                     v
                Lưu lịch sử
                     |
                     v
              Cập nhật Elo
                     |
                     v
                End Game
```

---

# 7. ĐẶC TẢ CHỨC NĂNG CHI TIẾT

# 7.1. MODULE AUTHENTICATION

### FR-001: Đăng ký tài khoản

**Mục đích:** Cho phép người dùng tạo tài khoản trên nền tảng.

**Trường dữ liệu:**

| Trường | Kiểu | Bắt buộc |
|---|---|---|
| Username | String | Có |
| Email | String | Có |
| Password | String | Có |
| Confirm Password | String | Có |

**Business Rules:**

- Username phải đáp ứng giới hạn độ dài.
- Email phải đúng định dạng.
- Email không được trùng.
- Mật khẩu phải đáp ứng yêu cầu bảo mật.
- Confirm Password phải trùng Password.
- Mật khẩu không được lưu trực tiếp trong database.

**Acceptance Criteria:**

- AC-001: Người dùng đăng ký thành công khi tất cả dữ liệu hợp lệ.
- AC-002: Hệ thống từ chối email đã tồn tại.
- AC-003: Hệ thống từ chối mật khẩu không đáp ứng yêu cầu.
- AC-004: Hệ thống thông báo lỗi phù hợp khi dữ liệu không hợp lệ.
- AC-005: Sau khi đăng ký, người dùng có thể đăng nhập.

### FR-002: Đăng nhập

**Mục đích:** Xác thực người dùng trước khi tham gia các hoạt động cần tài khoản.

**Trường dữ liệu:**
- Email.
- Password.

**Acceptance Criteria:**

- AC-006: Đăng nhập thành công khi thông tin hợp lệ.
- AC-007: Không cho phép truy cập chức năng được bảo vệ khi chưa xác thực.
- AC-008: Token được quản lý an toàn.
- AC-009: Hệ thống xử lý phiên đăng nhập hết hạn.

---

# 7.2. MODULE PROFILE

### FR-004: Hồ sơ người chơi

**Thông tin hiển thị:**

| Trường | Mô tả |
|---|---|
| Avatar | Ảnh đại diện |
| Username | Tên người chơi |
| Elo | Điểm xếp hạng |
| Wins | Số trận thắng |
| Losses | Số trận thua |
| Draws | Số trận hòa |
| Total Games | Tổng số trận |
| Member Since | Ngày tham gia |

**Acceptance Criteria:**

- AC-010: Người chơi xem được hồ sơ của mình.
- AC-011: Người chơi có thể xem hồ sơ người khác.
- AC-012: Thống kê hiển thị khớp với dữ liệu trận đấu đã lưu.
- AC-013: Người chơi có thể thay đổi thông tin được phép chỉnh sửa.

---

# 7.3. MODULE CHESS GAME

### FR-005: Hiển thị bàn cờ

**Mục đích:** Hiển thị bàn cờ tướng tiêu chuẩn.

**Yêu cầu giao diện:**

- Bàn cờ có 9 đường dọc và 10 đường ngang.
- Có sông chia hai bên.
- Có khu vực cung Tướng.
- Hiển thị đầy đủ 32 quân lúc bắt đầu.
- Hỗ trợ quân Đỏ và quân Đen.
- Có thể lựa chọn quân bằng chuột hoặc thao tác chạm.
- Có thể hiển thị nước đi vừa thực hiện.
- Có thể hiển thị quân đang được lựa chọn.

### FR-006: Di chuyển quân

**Quy trình:**

1. Người chơi chọn quân.
2. Hệ thống hiển thị các ô có thể di chuyển.
3. Người chơi chọn vị trí đích.
4. Client gửi nước đi lên server.
5. Server xác thực nước đi.
6. Server trả về trạng thái bàn cờ mới.

**Acceptance Criteria:**

- AC-014: Chỉ quân thuộc người chơi hiện tại mới được chọn.
- AC-015: Người chơi không thể đánh khi không đến lượt.
- AC-016: Nước đi sai luật bị server từ chối.
- AC-017: Nước đi hợp lệ được đồng bộ đến hai người chơi.
- AC-018: Bàn cờ không bị cập nhật sai khi nhận phản hồi lỗi.

### FR-007: Kiểm tra luật

Game Engine phải xử lý:

- Quy tắc di chuyển của Tướng.
- Quy tắc di chuyển của Sĩ.
- Quy tắc di chuyển của Tượng.
- Quy tắc di chuyển của Xe.
- Quy tắc di chuyển của Pháo.
- Quy tắc di chuyển của Mã.
- Quy tắc di chuyển của Tốt.
- Chiếu tướng.
- Chiếu bí.
- Hai tướng đối mặt.
- Không cho phép người chơi tự đưa Tướng vào thế bị chiếu.
- Những tình huống kết thúc trận khác theo bộ luật được chọn.

**Quy định quan trọng:** Bộ luật xử lý các trường hợp hòa do lặp thế, chiếu dai và đuổi dai phải được thống nhất thành một phiên bản Rule Set riêng trước khi đưa Ranked vào hoạt động chính thức.

Client chỉ hỗ trợ hiển thị và tương tác. Backend là nguồn xác thực cuối cùng về tính hợp lệ của nước đi.

### FR-010: Đồng hồ thi đấu

**Chế độ Ranked:**
- Thời gian đề xuất: 10 phút/người.
- Không có thời gian cộng sau nước đi trong MVP.
- Server quản lý thời gian chính xác.

**Chế độ Casual:**
- Có thể không giới hạn thời gian.

**Acceptance Criteria:**

- AC-019: Đồng hồ bắt đầu khi trận đấu bắt đầu.
- AC-020: Đồng hồ người chơi đang đánh giảm thời gian.
- AC-021: Đồng hồ người chơi không đến lượt không giảm.
- AC-022: Khi hết giờ, server xác định kết quả.
- AC-023: Đồng hồ hiển thị nhất quán trên hai thiết bị.

### FR-011: Kết thúc trận đấu

Các trường hợp:

- Chiếu bí.
- Hết giờ.
- Một người đầu hàng.
- Hai người đồng ý hòa.
- Trận đấu bị hủy theo quy tắc hệ thống.
- Một người mất kết nối quá thời gian cho phép trong Ranked.

Sau khi kết thúc:

- Hiển thị kết quả.
- Lưu trận đấu.
- Cập nhật thống kê.
- Cập nhật Elo nếu là Ranked.
- Cho phép quay lại Lobby hoặc tái đấu.

---

# 7.4. MODULE ROOM

### FR-012: Tạo phòng riêng

**Thông tin đầu vào:**

| Trường | Mô tả |
|---|---|
| Mode | Casual |
| Time Control | Có giới hạn hoặc không |
| Room Visibility | Private |

**Business Rules:**

- Mỗi phòng chỉ có hai người chơi.
- Hệ thống tạo Room ID duy nhất.
- Room Code phải đủ khó đoán.
- Người tạo phòng là Host.
- Host được xếp vào một màu quân.
- Phòng chờ hết hạn nếu không có người tham gia trong khoảng thời gian cấu hình.

### FR-013: Tham gia phòng

**Luồng:**

- Người chơi nhập Room Code.
- Backend kiểm tra phòng.
- Kiểm tra phòng còn chỗ.
- Kiểm tra phòng chưa bắt đầu hoặc đã kết thúc.
- Xác nhận tham gia.

**Acceptance Criteria:**

- AC-024: Người chơi tham gia thành công khi phòng hợp lệ và còn chỗ.
- AC-025: Không cho phép người thứ ba tham gia trận.
- AC-026: Không cho tham gia phòng đã hết hạn.
- AC-027: Hai người nhìn thấy trạng thái của nhau.

---

# 7.5. MODULE MATCHMAKING

### FR-014: Tìm trận

**Mục đích:** Giúp người chơi tìm đối thủ tự động.

**Các chế độ:**

| Chế độ | Xếp hạng | Phòng |
|---|---|---|
| Ranked | Có Elo | Ghép tự động |
| Casual | Không thay đổi Elo | Ghép tự động |

**Business Rules:**

- Một tài khoản chỉ được tham gia một hàng đợi tại một thời điểm.
- Khi ghép thành công, server tạo phòng trận đấu.
- Người chơi có thể hủy tìm trận.
- Không ghép hai tài khoản có cùng ID.
- Ưu tiên đối thủ có Elo gần nhau trong Ranked.
- Phạm vi Elo được mở rộng dần theo thời gian chờ.

**Acceptance Criteria:**

- AC-028: Người dùng có thể bắt đầu tìm trận.
- AC-029: Người dùng có thể hủy tìm trận.
- AC-030: Ghép trận thành công chuyển cả hai người vào cùng phòng.
- AC-031: Người chơi không bị ghép đồng thời vào hai trận.

---

# 7.6. MODULE VOICE CHAT

### FR-015: Kết nối voice chat

**Mục đích:** Cho phép hai người nói chuyện trực tiếp trong trận đấu.

**Công nghệ:** WebRTC kết hợp Socket.IO Signaling.

**Yêu cầu:**

- Voice chat hoạt động trong phạm vi một phòng đấu.
- Chỉ người chơi thuộc phòng mới được tham gia voice.
- Người dùng phải cấp quyền microphone.
- Hỗ trợ kết nối trực tiếp hoặc thông qua TURN relay.
- Không ghi âm hoặc lưu trữ nội dung cuộc trò chuyện trong MVP.
- Voice không phụ thuộc vào trạng thái nước đi.

### FR-016: Microphone

Các trạng thái:

| Trạng thái | Mô tả |
|---|---|
| Disabled | Chưa bật micro |
| Requesting | Đang xin quyền |
| Connecting | Đang thiết lập kết nối |
| Connected | Đã kết nối |
| Muted | Đã tắt micro |
| Failed | Kết nối thất bại |

**Acceptance Criteria:**

- AC-032: Người chơi bật micro thành công khi có quyền và thiết bị phù hợp.
- AC-033: Tắt micro ngừng gửi âm thanh.
- AC-034: Khi thiếu quyền microphone, hiển thị hướng dẫn phù hợp.
- AC-035: Lỗi voice không làm gián đoạn trận cờ.

### FR-017: Mute đối thủ

- Người dùng có thể tắt âm thanh từ đối thủ.
- Mute chỉ tác động đến thiết bị của người sử dụng.
- Không được tự động tắt micro của đối thủ.
- Trạng thái mute có thể thay đổi trong trận.

---

# 7.7. MODULE RANKING

### FR-019: Elo

**Elo khởi tạo:** 1000.

Công thức Elo:

E_new = E_old + K × (S - Expected Score)

Trong đó:

- E_old: Elo trước trận.
- K: Hệ số điều chỉnh.
- S: Kết quả thực tế.
- Expected Score: Điểm kỳ vọng dựa trên chênh lệch Elo.

MVP đề xuất K = 32.

**Business Rules:**

- Chỉ Ranked mới ảnh hưởng đến Elo.
- Casual không thay đổi Elo.
- Một trận chỉ được cập nhật Elo một lần.
- Hủy trận không tính Elo.
- Kết quả do server xác định.
- Hai người đều được cập nhật điểm theo cùng một kết quả trận đấu.

---

# 7.8. MODULE HISTORY

### FR-020: Lịch sử trận đấu

Thông tin lưu:

- ID trận.
- Người chơi Đỏ.
- Người chơi Đen.
- Chế độ trận.
- Thời gian bắt đầu.
- Thời gian kết thúc.
- Kết quả.
- Elo trước trận.
- Elo sau trận.
- Danh sách các nước đi.

### FR-029: Xem lại trận đấu

Người dùng có thể:

- Xem thông tin trận đã chơi.
- Xem từng nước đi.
- Chuyển đến nước đi tiếp theo.
- Quay lại nước đi trước đó.
- Phát lại toàn bộ trận đấu.

Chức năng xem lại có thể đưa vào P1 sau khi hệ thống lưu lịch sử nước đi ổn định.

---

# 7.9. MODULE SOCIAL

### FR-023: Tìm kiếm người chơi

Cho phép tìm kiếm theo username.

### FR-024: Kết bạn

Các trạng thái:

- NONE: Chưa có quan hệ.
- PENDING: Đã gửi lời mời.
- ACCEPTED: Đã là bạn bè.
- REJECTED: Lời mời bị từ chối.
- BLOCKED: Người dùng đã bị chặn.

### FR-028: Báo cáo người chơi

Người dùng có thể báo cáo đối thủ khi gặp hành vi không phù hợp.

Lý do đề xuất:

- Quấy rối.
- Xúc phạm.
- Spam.
- Hành vi không phù hợp khác.

Không thu thập hoặc lưu bản ghi âm voice chat trong MVP.

---

# 8. BUSINESS RULES – QUY TẮC NGHIỆP VỤ

| ID | Quy tắc |
|---|---|
| BR-001 | Một trận chỉ có hai người chơi |
| BR-002 | Mỗi người chơi chỉ có một màu quân |
| BR-003 | Server kiểm tra mọi nước đi |
| BR-004 | Chỉ người đến lượt mới được gửi nước đi hợp lệ |
| BR-005 | Trạng thái bàn cờ do server quản lý |
| BR-006 | Một trận phải có trạng thái rõ ràng |
| BR-007 | Mỗi trận chỉ được kết thúc một lần |
| BR-008 | Elo chỉ cập nhật sau trận Ranked hợp lệ |
| BR-009 | Casual không ảnh hưởng đến Elo |
| BR-010 | Voice chat chỉ được cấp quyền cho thành viên phòng |
| BR-011 | Người chơi có thể tắt micro bất cứ lúc nào |
| BR-012 | Mất voice không làm kết thúc trận |
| BR-013 | Người chơi chỉ được gửi một yêu cầu tìm trận tại một thời điểm |
| BR-014 | Phòng riêng chỉ chứa tối đa hai người chơi |
| BR-015 | Người dùng chưa đăng nhập không được tham gia thi đấu |

## 8.1. Trạng thái trận đấu

| Trạng thái | Ý nghĩa |
|---|---|
| WAITING | Đang chờ đối thủ |
| READY | Đủ người chơi, chờ bắt đầu |
| IN_PROGRESS | Đang thi đấu |
| COMPLETED | Đã kết thúc |
| CANCELLED | Đã hủy |
| EXPIRED | Phòng hết hạn |

Việc thay đổi trạng thái phải được thực hiện thông qua backend.

## 8.2. Xử lý mất kết nối

- Nếu một người mất kết nối, trận đấu vẫn được giữ trong thời gian ân hạn.
- Người chơi có thể kết nối lại và khôi phục trạng thái.
- Thời gian ân hạn đề xuất: 60 giây, có thể cấu hình.
- Nếu Ranked và người chơi không kết nối lại trong thời gian quy định, server xử lý kết quả theo quy tắc mất kết nối.
- Trong Casual, trận có thể được đánh dấu bỏ dở hoặc kết thúc theo quy tắc phòng.
- Không được để frontend tự quyết định người thắng.

---

# 9. UI/UX REQUIREMENTS

## 9.1. Phong cách thiết kế

Định hướng:

- Hiện đại.
- Tối giản.
- Dễ sử dụng.
- Kết hợp yếu tố truyền thống của cờ tướng với phong cách gaming.
- Ưu tiên khả năng đọc và nhận biết trạng thái trận đấu.

## 9.2. Responsive Design

### Desktop

- Sidebar điều hướng.
- Nội dung chính ở trung tâm.
- Bàn cờ chiếm phần lớn khu vực chơi.
- Panel bên phải cho lịch sử và thông tin.
- Voice controls luôn dễ tìm.

### Tablet

- Thu gọn sidebar.
- Panel thông tin có thể thu gọn.
- Bàn cờ tự điều chỉnh kích thước.

### Mobile

- Điều hướng bằng thanh menu dưới hoặc menu thu gọn.
- Bàn cờ chiếm chiều rộng tối đa có thể.
- Thông tin đối thủ hiển thị phía trên và dưới bàn cờ.
- Các chức năng xin hòa, đầu hàng và lịch sử được đưa vào khu vực điều khiển phụ.
- Voice controls cần có kích thước dễ thao tác bằng ngón tay.
- Không được để bàn cờ bị tràn ngang màn hình.

## 9.3. Các trang cần thiết kế UI/UX

| Mã | Trang | Thành phần |
|---|---|---|
| UI-01 | Home | Hero, giới thiệu, CTA |
| UI-02 | Login | Form đăng nhập |
| UI-03 | Register | Form đăng ký |
| UI-04 | Lobby | Tìm trận, tạo phòng |
| UI-05 | Game Room | Bàn cờ, voice, đồng hồ |
| UI-06 | Profile | Avatar, Elo, thành tích |
| UI-07 | Leaderboard | Bảng xếp hạng |
| UI-08 | Friends | Tìm kiếm và danh sách bạn |
| UI-09 | Match Result | Kết quả sau trận |

---

# 10. TECHNICAL REQUIREMENTS

## 10.1. Công nghệ đề xuất

| Layer | Technology |
|---|---|
| Frontend | React |
| Language | TypeScript |
| Build Tool | Vite |
| UI | Tailwind CSS |
| Routing | React Router |
| Backend | Node.js |
| Framework | Express.js |
| Realtime | Socket.IO |
| Voice | WebRTC |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT và Refresh Token |
| TURN | TURN server |
| Version Control | Git và GitHub |

## 10.2. System Architecture

```text
                  CLIENT
               React + TS
                    |
          ---------------------
          |                   |
      HTTP API             Socket.IO
          |                   |
          |             Realtime Events
          |                   |
          ------- BACKEND ----
                 Node.js
                    |
       ----------------------------
       |       |       |          |
      Auth   Room    Game      Ranking
                      Engine
       |       |       |          |
       ----------------------------
                    |
                PostgreSQL

          WebRTC Audio Connection
                    |
              STUN / TURN
```

## 10.3. Nguyên tắc kiến trúc

1. Backend là nguồn dữ liệu chính thức của trận đấu.
2. Client chỉ gửi yêu cầu và hiển thị trạng thái.
3. Mọi nước đi phải được xác thực trước khi cập nhật.
4. Voice chat không được phụ thuộc vào game engine.
5. Các module cần được tách biệt.
6. Trận đấu phải có cơ chế khôi phục khi reconnect.
7. Các event realtime cần xác thực tài khoản và quyền tham gia phòng.

## 10.4. Socket Events đề xuất

| Event | Hướng | Chức năng |
|---|---|---|
| room:create | Client → Server | Tạo phòng |
| room:join | Client → Server | Tham gia phòng |
| room:joined | Server → Client | Xác nhận tham gia |
| match:find | Client → Server | Tìm trận |
| match:cancel | Client → Server | Hủy tìm trận |
| match:found | Server → Client | Ghép thành công |
| game:start | Server → Client | Bắt đầu trận |
| game:move | Client → Server | Gửi nước đi |
| game:move-accepted | Server → Client | Chấp nhận nước đi |
| game:move-rejected | Server → Client | Từ chối nước đi |
| game:state | Server → Client | Cập nhật trạng thái |
| game:result | Server → Client | Gửi kết quả |
| game:reconnect | Client → Server | Khôi phục kết nối |
| game:resign | Client → Server | Đầu hàng |
| game:draw-offer | Client → Server | Xin hòa |
| game:draw-response | Client → Server | Phản hồi hòa |
| voice:offer | Client → Server | WebRTC Offer |
| voice:answer | Client → Server | WebRTC Answer |
| voice:ice-candidate | Client → Server | ICE Candidate |

Tên event trên là quy ước thiết kế đề xuất. Payload và quy tắc xác thực cần được định nghĩa trong tài liệu Socket Events riêng.

---

# 11. DATABASE REQUIREMENTS

## 11.1. Các bảng dữ liệu chính

### users

| Field | Type | Mô tả |
|---|---|---|
| id | UUID | Khóa chính |
| username | VARCHAR | Tên tài khoản |
| email | VARCHAR | Email |
| password_hash | VARCHAR | Mật khẩu đã hash |
| avatar_url | TEXT | Ảnh đại diện |
| created_at | TIMESTAMP | Ngày tạo |
| updated_at | TIMESTAMP | Ngày cập nhật |

### player_stats

| Field | Type | Mô tả |
|---|---|---|
| id | UUID | Khóa chính |
| user_id | UUID | Người chơi |
| elo | INTEGER | Điểm Elo |
| wins | INTEGER | Số trận thắng |
| losses | INTEGER | Số trận thua |
| draws | INTEGER | Số trận hòa |
| total_games | INTEGER | Tổng trận |

### rooms

| Field | Type | Mô tả |
|---|---|---|
| id | UUID | Khóa chính |
| room_code | VARCHAR | Mã phòng |
| host_id | UUID | Người tạo |
| mode | ENUM | Ranked/Casual |
| status | ENUM | Trạng thái |
| created_at | TIMESTAMP | Thời gian tạo |

### games

| Field | Type | Mô tả |
|---|---|---|
| id | UUID | Khóa chính |
| room_id | UUID | Phòng |
| red_player_id | UUID | Người chơi Đỏ |
| black_player_id | UUID | Người chơi Đen |
| mode | ENUM | Ranked/Casual |
| result | ENUM | RED_WIN/BLACK_WIN/DRAW |
| status | ENUM | Trạng thái |
| started_at | TIMESTAMP | Bắt đầu |
| ended_at | TIMESTAMP | Kết thúc |

### game_moves

| Field | Type | Mô tả |
|---|---|---|
| id | UUID | Khóa chính |
| game_id | UUID | Trận đấu |
| move_number | INTEGER | Số thứ tự |
| player_id | UUID | Người đi |
| from_position | VARCHAR | Vị trí xuất phát |
| to_position | VARCHAR | Vị trí đích |
| state_after_move | JSONB | Trạng thái sau nước đi |
| created_at | TIMESTAMP | Thời gian |

### friendships

| Field | Type | Mô tả |
|---|---|---|
| id | UUID | Khóa chính |
| requester_id | UUID | Người gửi |
| receiver_id | UUID | Người nhận |
| status | ENUM | Trạng thái |
| created_at | TIMESTAMP | Ngày tạo |

### elo_history

| Field | Type | Mô tả |
|---|---|---|
| id | UUID | Khóa chính |
| user_id | UUID | Người chơi |
| game_id | UUID | Trận đấu |
| old_elo | INTEGER | Điểm cũ |
| new_elo | INTEGER | Điểm mới |
| created_at | TIMESTAMP | Thời gian |

## 11.2. Yêu cầu dữ liệu

- UUID được sử dụng làm định danh chính.
- Email phải unique.
- Username có quy tắc unique phù hợp.
- Dữ liệu liên quan giữa các bảng phải có khóa ngoại.
- Không cho phép cập nhật Elo trùng lặp.
- Dữ liệu kết quả phải được lưu trong transaction phù hợp.
- Trạng thái trận đấu cần được quản lý chặt chẽ.
- Lịch sử nước đi phải có thứ tự xác định.

---

# 12. NON-FUNCTIONAL REQUIREMENTS

## 12.1. Performance

- Trang chính phải tải trong thời gian hợp lý trên mạng thông thường.
- Bàn cờ phải phản hồi thao tác nhanh.
- Nước đi phải được đồng bộ trong thời gian gần thực.
- Giao diện không bị giật khi cập nhật trạng thái trận.
- Tối ưu tải âm thanh và kết nối realtime.

## 12.2. Security

- Mật khẩu phải được hash bằng thuật toán phù hợp.
- Các API cần xác thực và phân quyền.
- Socket connection phải xác thực.
- Không cho phép người ngoài phòng gửi nước đi.
- Chống gửi nước đi liên tục bất thường.
- Kiểm tra dữ liệu đầu vào ở cả client và server.
- Có giới hạn số lần đăng nhập và tìm trận phù hợp.
- Chỉ sử dụng HTTPS/WSS trên môi trường production.

## 12.3. Reliability

- Server phải là nguồn trạng thái trận đấu đáng tin cậy.
- Có cơ chế reconnect.
- Có thể khôi phục trận sau khi tải lại trang.
- Xử lý trường hợp gửi event trùng.
- Lưu kết quả có tính nhất quán.

## 12.4. Compatibility

Website cần được kiểm thử trên các trình duyệt phổ biến:

- Google Chrome.
- Microsoft Edge.
- Mozilla Firefox.
- Safari.

Thiết bị kiểm thử:

- Desktop Windows.
- Laptop.
- Tablet.
- Smartphone Android.
- Smartphone iOS.

Voice chat phụ thuộc vào khả năng hỗ trợ WebRTC và quyền microphone của trình duyệt, do đó cần kiểm thử riêng trên từng nền tảng mục tiêu.

## 12.5. Privacy

- Không tự động bật microphone.
- Không ghi âm voice chat trong MVP.
- Hiển thị rõ khi micro đang hoạt động.
- Người dùng có thể tắt micro ngay lập tức.
- Chỉ truyền voice đến người tham gia cùng phòng.

---

# 13. ERROR HANDLING

| Error Code | Trường hợp | Cách xử lý |
|---|---|---|
| AUTH_001 | Sai thông tin đăng nhập | Hiển thị thông báo |
| AUTH_002 | Email đã tồn tại | Yêu cầu email khác |
| ROOM_001 | Phòng không tồn tại | Thông báo |
| ROOM_002 | Phòng đã đầy | Từ chối tham gia |
| ROOM_003 | Phòng đã hết hạn | Thông báo |
| GAME_001 | Sai lượt | Từ chối nước đi |
| GAME_002 | Nước đi không hợp lệ | Hiển thị lỗi |
| GAME_003 | Trận đã kết thúc | Không nhận nước đi |
| MATCH_001 | Đang tìm trận | Không cho tạo queue mới |
| VOICE_001 | Không có quyền micro | Hướng dẫn cấp quyền |
| VOICE_002 | Không kết nối được voice | Thông báo và cho kết nối lại |
| NETWORK_001 | Mất kết nối | Hiển thị trạng thái |
| NETWORK_002 | Reconnect thất bại | Cho phép thử lại hoặc xử lý theo luật trận |

Tất cả lỗi cần có thông báo dễ hiểu, không hiển thị stack trace hoặc thông tin nội bộ cho người dùng.

---

# 14. ANALYTICS & EVENT TRACKING

MVP cần ghi nhận những sự kiện quan trọng để đánh giá trải nghiệm.

| Event | Mô tả |
|---|---|
| user_registered | Người dùng đăng ký |
| user_login | Đăng nhập |
| lobby_viewed | Truy cập Lobby |
| match_search_started | Bắt đầu tìm trận |
| match_found | Ghép được đối thủ |
| room_created | Tạo phòng |
| room_joined | Tham gia phòng |
| game_started | Trận bắt đầu |
| game_completed | Trận hoàn thành |
| voice_connected | Voice kết nối |
| voice_disconnected | Voice ngắt kết nối |
| user_resigned | Người chơi đầu hàng |
| reconnect_success | Kết nối lại thành công |
| elo_updated | Elo được cập nhật |

Không ghi lại nội dung âm thanh người dùng trong hệ thống analytics.

---

# 15. TESTING REQUIREMENTS

## 15.1. Functional Testing

- Kiểm tra đăng ký và đăng nhập.
- Kiểm tra tạo phòng.
- Kiểm tra tham gia phòng.
- Kiểm tra ghép trận.
- Kiểm tra luật từng quân.
- Kiểm tra chiếu tướng.
- Kiểm tra chiếu bí.
- Kiểm tra đồng hồ.
- Kiểm tra đầu hàng và xin hòa.
- Kiểm tra kết quả và Elo.

## 15.2. Realtime Testing

- Hai người gửi và nhận nước đi.
- Kiểm tra thứ tự nước đi.
- Kiểm tra trường hợp nhận event trùng.
- Kiểm tra reconnect.
- Kiểm tra người chơi rời phòng.
- Kiểm tra người ngoài phòng gửi event.

## 15.3. Voice Testing

- Cấp quyền microphone.
- Bật/tắt micro.
- Mute đối thủ.
- Ngắt kết nối và kết nối lại.
- Kiểm tra qua hai mạng khác nhau.
- Kiểm tra khi không có microphone.
- Kiểm tra trên desktop và mobile.

## 15.4. Responsive Testing

- Kiểm tra bàn cờ trên màn hình nhỏ.
- Kiểm tra nút voice.
- Kiểm tra thanh điều hướng.
- Kiểm tra bố cục thông tin người chơi.
- Kiểm tra không bị tràn ngang.
- Kiểm tra thao tác cảm ứng.

---

# 16. RELEASE CRITERIA – ĐIỀU KIỆN PHÁT HÀNH MVP

Sản phẩm được xem là đủ điều kiện phát hành thử nghiệm khi:

1. Người dùng có thể đăng ký và đăng nhập.
2. Hai người có thể tham gia một trận.
3. Luật cờ cơ bản hoạt động đúng.
4. Backend kiểm tra nước đi.
5. Hai thiết bị hiển thị cùng trạng thái bàn cờ.
6. Đồng hồ hoạt động chính xác.
7. Voice chat có thể hoạt động giữa hai người.
8. Người chơi có thể bật/tắt micro và mute đối thủ.
9. Mất kết nối không làm mất dữ liệu trận ngay lập tức.
10. Kết quả trận đấu được lưu chính xác.
11. Elo được cập nhật đúng một lần.
12. Giao diện hoạt động trên desktop và mobile.
13. Không còn lỗi nghiêm trọng liên quan đến bảo mật hoặc kết quả trận đấu.

---

# 17. DEVELOPMENT ROADMAP

| Milestone | Công việc | Sản phẩm bàn giao |
|---|---|---|
| M1 | Product Design | PRD, Sitemap, User Flow |
| M2 | UI/UX Design | Wireframe, UI Design |
| M3 | Game Engine | Bàn cờ và luật cờ |
| M4 | Multiplayer | Socket.IO, phòng đấu |
| M5 | Voice Chat | WebRTC |
| M6 | Account & Ranking | Authentication, Elo |
| M7 | Social & History | Bạn bè, lịch sử trận |
| M8 | Testing & Deployment | MVP trực tuyến |

## Thứ tự triển khai ưu tiên

1. Bàn cờ và game engine.
2. Multiplayer và đồng bộ nước đi.
3. Voice chat.
4. Account và hệ thống hồ sơ.
5. Matchmaking, Elo và lịch sử.
6. Tính năng cộng đồng.
7. Kiểm thử và triển khai.

Không nên phát triển AI, giải đấu hoặc livestream trước khi hệ thống chơi cờ và voice hoạt động ổn định.

---

# 18. RISKS & MITIGATION

| Rủi ro | Mức độ | Phương án |
|---|---|---|
| Luật cờ phức tạp | Cao | Viết engine độc lập, kiểm thử từng quy tắc |
| Đồng bộ trạng thái sai | Cao | Server authoritative |
| WebRTC không kết nối | Cao | STUN/TURN và kiểm thử nhiều mạng |
| Ít người chơi | Cao | Ưu tiên phòng riêng |
| Gian lận kết quả | Cao | Server xác thực nước đi và kết quả |
| Voice quấy rối | Trung bình | Mute, rời phòng, report |
| Giao diện mobile khó sử dụng | Trung bình | Mobile-first testing |
| Phạm vi dự án quá lớn | Cao | Giữ P0, hoãn P2 |

---

# 19. OPEN QUESTIONS – CÁC QUYẾT ĐỊNH CẦN CHỐT

Các nội dung sau cần được thống nhất trước khi hoàn thiện thiết kế và triển khai chính thức.

| ID | Vấn đề | Đề xuất mặc định |
|---|---|---|
| OQ-01 | Bộ luật cờ | Chọn một bộ luật cờ tướng tiêu chuẩn và đặc tả các trường hợp hòa |
| OQ-02 | Thời gian Ranked | 10 phút/người, không cộng giờ |
| OQ-03 | Elo khởi tạo | 1000 |
| OQ-04 | Hệ số Elo K | 32 |
| OQ-05 | Phòng riêng | Casual, không ảnh hưởng Elo |
| OQ-06 | Thời gian reconnect | 60 giây, có thể cấu hình |
| OQ-07 | Tài khoản | Email và mật khẩu |
| OQ-08 | Voice | WebRTC, không ghi âm |
| OQ-09 | Ngôn ngữ | Tiếng Việt trước tiên |
| OQ-10 | Mobile | Responsive Web, chưa làm ứng dụng độc lập |

Các giá trị này là đề xuất cho MVP và cần được xác nhận trước khi đưa vào cấu hình production.

---

# 20. KẾT LUẬN

Xiangqi Social được phát triển với mục tiêu kết hợp ba yếu tố: chơi cờ tướng trực tuyến, thi đấu cạnh tranh và giao lưu cộng đồng.

Giá trị khác biệt quan trọng nhất của sản phẩm là khả năng trò chuyện bằng giọng nói ngay trong quá trình thi đấu, giúp tái tạo trải nghiệm tương tác trực tiếp giữa hai người chơi.

MVP tập trung xây dựng một hệ thống hoạt động hoàn chỉnh với các chức năng:

- Tài khoản và hồ sơ người chơi.
- Chơi cờ tướng 1v1.
- Phòng riêng và ghép trận.
- Đồng bộ nước đi realtime.
- Voice chat.
- Đồng hồ thi đấu.
- Elo và lịch sử trận đấu cơ bản.

Sau khi MVP hoạt động ổn định, sản phẩm có thể mở rộng thành một nền tảng cộng đồng cờ tướng với bạn bè, câu lạc bộ, giải đấu và AI phân tích trận đấu.

**Nguyên tắc phát triển:** Ưu tiên tính chính xác của luật cờ, độ ổn định của hệ thống realtime và chất lượng trải nghiệm voice chat trước số lượng tính năng.

---

**END OF DOCUMENT – XIANGQI SOCIAL PRD v1.0**