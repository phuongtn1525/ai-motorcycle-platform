# Motorcycle Schema Documentation

## Collection: motorcycles

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| brand | string | ✅ | Tên hãng (Honda, Yamaha...) |
| model | string | ✅ | Tên model (CB500X) |
| full_name | string | ✅ | brand + model |
| category | string | ✅ | naked/sport/adventure/touring/cruiser/retro |
| price_vnd | number | ✅ | Giá niêm yết VND |
| specs.engine_cc | number | ✅ | Dung tích xi lanh |
| specs.cylinders | number | ✅ | Số xi lanh |
| specs.horsepower | number | ✅ | Công suất cực đại (HP) |
| specs.torque_nm | number | ✅ | Mô-men xoắn (Nm) |
| specs.wet_weight_kg | number | ✅ | Khối lượng có dầu (kg) |
| specs.seat_height_mm | number | ✅ | Chiều cao yên (mm) |
| specs.fuel_tank_l | number | ✅ | Dung tích bình xăng (L) |
| specs.abs | boolean | ✅ | Có ABS không |
| derived | object | ❌ | Tính sau bằng Python |
| embedding | array | ❌ | Vector 768d, thêm ở Phase 3 |
| meta.source_url | string | ✅ | Nguồn dữ liệu |
| meta.verified | boolean | ✅ | Đã verify chưa |