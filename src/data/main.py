import json
import random

# Сколько объектов оставить
COUNT = 1000

# Исходный файл
INPUT_FILE = r"E:\Учеба\6 семестр\ГИТ\ЛР7\project\mycard\mapgl-react-app\src\data\rostovskaia-oblast.geojson"

# Новый файл
OUTPUT_FILE = r"E:\Учеба\6 семестр\ГИТ\ЛР7\project\mycard\mapgl-react-app\src\data\data.geojson"

# Чтение GeoJSON
with open(INPUT_FILE, "r", encoding="utf-8") as f:
    data = json.load(f)

# Получаем все объекты
features = data["features"]

# Проверка количества
if len(features) < COUNT:
    raise Exception(f"В файле только {len(features)} объектов")

# Случайно выбираем 1000 объектов
selected_features = random.sample(features, COUNT)

# Создаём новый GeoJSON
new_geojson = {
    "type": "FeatureCollection",
    "features": selected_features
}

# Сохраняем
with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
    json.dump(new_geojson, f, ensure_ascii=False, indent=2)

print(f"Готово! Сохранено {COUNT} объектов в {OUTPUT_FILE}")