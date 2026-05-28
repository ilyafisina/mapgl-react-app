import React, { useEffect, useRef, useState } from 'react';
import { load } from '@2gis/mapgl';
import { useMapglContext } from './MapglContext';
import { MapWrapper } from './MapWrapper';

import { FeatureCollection, Geometry, GeoJsonProperties } from 'geojson';
import geoData from './data/data.json';

export const MAP_CENTER: [number, number] = [39.7015, 47.2357]; // Ростов-на-Дону

export default function Mapgl() {
  const { setMapglContext } = useMapglContext();

  const mapRef = useRef<any>(null);
  const layersRef = useRef<any>({ heatmap: null, points: null });

  const [trafficOn, setTrafficOn] = useState(false);
  const [globeOn, setGlobeOn] = useState(false);
  const [fogOn, setFogOn] = useState(false);
  const [immersiveRoadsOn, setImmersiveRoadsOn] = useState(false);
  const [heatmapOn, setHeatmapOn] = useState(false);

  const patch = (partialStyleState: Record<string, any>) => {
    const map = mapRef.current;
    if (!map) return;
    map.patchStyleState(partialStyleState);
    // DEBUG: выводим состояние после применения
    setTimeout(() => {
      if (typeof map.getStyleState === 'function') {
        console.log('after patch:', map.getStyleState());
      } else {
        console.log('after patch, map.styleState:', (map as any).styleState);
      }
    }, 200);
  };

  useEffect(() => {
    let map: any;

    load().then((mapgl) => {
      map = new mapgl.Map('map-container', {
        center: MAP_CENTER,
        zoom: 13,
        pitch: 85,

        maxPitch: 89,
        lowZoomMaxPitch: 45,
        key: 'bc9e228a-9a9f-4517-a593-9613a8aed224',
        style:'bc6cbef3-14bf-4813-b117-19f3dc7d52fa',
        graphicsPreset: 'immersive',
        trafficOn: false,
        trafficControl: true,
        styleState: {
          globeEnabled: false,
          fogEnabled: false,
          skyEnabled: false,
          timeOfDay: 'auto',
          lightPreset: 'sun_modal',

          // ВАЖНО: если не работает — попробуй заменить на immersiveRoadsEnabled
          immersiveRoadsOn: false,
          // immersiveRoadsEnabled: false,
        },
      });

      mapRef.current = map;
      // DEBUG: посмотреть текущий styleState
      setTimeout(() => {
        try {
          // если метод есть
          if (typeof map.getStyleState === 'function') {
            console.log('getStyleState():', map.getStyleState());
          } else {
            console.log('map.getStyleState отсутствует');
          }

          // иногда состояние лежит прямо в объекте
          console.log('map.styleState:', (map as any).styleState);
        } catch (e) {
          console.log('Ошибка чтения styleState:', e);
        }
      }, 1000);
      // --- GeoJSON данные ДТП ---
      const data: FeatureCollection<Geometry, GeoJsonProperties> =
        geoData as FeatureCollection<Geometry, GeoJsonProperties>;

      // Источник данных
      const geoJsonSource = new mapgl.GeoJsonSource(map, {
        data,
        attributes: { visible: true },
      });

      // --- Тепловая карта ДТП ---
      const heatmapLayer = {
        id: 'dtp-heatmap-layer',
        source: geoJsonSource,
        filter: ['match', ['sourceAttr', 'visible'], [true], true, false],
        type: 'heatmap',
        style: {
          color: [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0, 'rgba(0, 0, 0, 0)',
            0.2, 'rgba(172, 32, 135, 1)',
            0.4, 'rgba(255, 154, 0, 1)',
            0.6, 'rgba(255, 252, 0, 1)',
            0.8, 'rgba(255, 255, 63, 1)',
            1, 'rgba(255, 255, 255, 1)',
          ],
          radius: 20,
          intensity: 0.8,
          opacity: 0.8,
          downscale: 1,
        },
      };

      // --- Слой с иконками ДТП ---
      const pointsLayer = {
        id: 'dtp-points-layer',
        source: geoJsonSource,
        filter: ['match', ['sourceAttr', 'visible'], [true], true, false],
        type: 'point',
        style: {
          iconImage: 'poi_overpass_i',
          iconWidth: 15,
          textField: ['get', 'category'],
          textFont: ['Noto_Sans'],
          textColor: '#0098ea',
          textHaloColor: '#fff',
          textHaloWidth: 1,
          textSize:10,
          iconPriority: 100,
          textPriority: 100,
        },
      };

      map.on('styleload', () => {
        map?.addLayer(heatmapLayer);
        map?.addLayer(pointsLayer);
        
        // Сохраняем ссылки на слои для переключения
        layersRef.current.heatmap = heatmapLayer;
        layersRef.current.points = pointsLayer;
        
        // Изначально показываем только иконки, удаляем тепловую карту
        setTimeout(() => {
          try {
            map?.removeLayer('dtp-heatmap-layer');
          } catch (e) {
            console.log('Ошибка при удалении слоя тепловой карты:', e);
          }
        }, 100);
      });

      // --- События пробок ---
      map.on('trafficshow', () => {
        setTrafficOn(true);
      });

      map.on('traffichide', () => {
        setTrafficOn(false);
      });

      setMapglContext({ mapglInstance: map, mapgl });
    });

    return () => {
      map && map.destroy();
      setMapglContext({ mapglInstance: undefined, mapgl: undefined });
    };
  }, [setMapglContext]);

  // --- Пробки ---
  const toggleTraffic = () => {
    const map = mapRef.current;
    if (!map) return;

    if (map.isTrafficOn()) {
      map.hideTraffic();
    } else {
      map.showTraffic();
    }
  };

  // --- Глобус ---
  const toggleGlobe = () => {
    const next = !globeOn;
    patch({ globeEnabled: next });
    setGlobeOn(next);
  };

  


  // --- Иммерсивные дороги ---
  const toggleImmersiveRoads = () => {
    const next = !immersiveRoadsOn;

    patch({
      immersiveRoadsOn: next,
    });

    setImmersiveRoadsOn(next);
  };

  // --- Переключение: Тепловая карта ↔ Иконки ---
  const toggleHeatmap = () => {
    const map = mapRef.current;
    if (!map) {
      console.error('Map не инициализирована');
      return;
    }

    const next = !heatmapOn;
    console.log('Переключение на:', next ? 'Тепловая карта' : 'Иконки');

    try {
      if (next) {
        // Показываем тепловую карту, скрываем иконки
        // Удаляем слой иконок, добавляем слой тепловой карты
        try {
          map.removeLayer('dtp-points-layer');
        } catch (e) {
          console.log('Слой иконок уже удален');
        }
        map.addLayer(layersRef.current.heatmap);
        console.log('✓ Тепловая карта включена');
      } else {
        // Скрываем тепловую карту, показываем иконки
        // Удаляем слой тепловой карты, добавляем слой иконок
        try {
          map.removeLayer('dtp-heatmap-layer');
        } catch (e) {
          console.log('Слой тепловой карты уже удален');
        }
        map.addLayer(layersRef.current.points);
        console.log('✓ Иконки включены');
      }
    } catch (error) {
      console.error('Ошибка при переключении слоев:', error);
    }

    setHeatmapOn(next);
  };

  // --- Стили кнопок ---
  const btnBase: React.CSSProperties = {
    padding: '8px 14px',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontFamily: 'sans-serif',
    fontSize: '11px',
    fontWeight: 600,
    transition: 'all 0.2s',
  };

  const btnOff: React.CSSProperties = {
    ...btnBase,
    background: '#2c2c2c',
    color: '#ccc',
  };

  const btnOn: React.CSSProperties = {
    ...btnBase,
    background: '#0098ea',
    color: '#fff',
  };

  return (
    <>
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          background: 'rgba(20,20,20,0.85)',
          padding: '14px',
          borderRadius: '12px',
          backdropFilter: 'blur(6px)',
          boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
          minWidth: '180px',
        }}
      >
        <div
          style={{
            color: '#fff',
            fontWeight: 700,
            fontSize: '12px',
            marginBottom: '4px',
            fontFamily: 'sans-serif',
          }}
        >
          Ростов-на-Дону
        </div>

        <button style={trafficOn ? btnOn : btnOff} onClick={toggleTraffic}>
          Пробки: {trafficOn ? 'ВКЛ' : 'ВЫКЛ'}
        </button>

        <button style={globeOn ? btnOn : btnOff} onClick={toggleGlobe}>
          Глобус: {globeOn ? 'ВКЛ' : 'ВЫКЛ'}
        </button>


        <button
          style={immersiveRoadsOn ? btnOn : btnOff}
          onClick={toggleImmersiveRoads}
        >
          Имм. дороги: {immersiveRoadsOn ? 'ВКЛ' : 'ВЫКЛ'}
        </button>

        <button
          style={heatmapOn ? btnOn : btnOff}
          onClick={toggleHeatmap}
        >
          Вид: {heatmapOn ? 'Тепловая карта' : 'Иконки'}
        </button>
      </div>

      <MapWrapper />
    </>
  );
}