import mqtt, { type MqttClient } from 'mqtt';
import { z } from 'zod';
import { env } from '../config/env';
import { InstallationModel } from '../models/Installation';
import type { SensorType } from '../constants';
import type { IncomingReading } from './ingestionService';
import { ingestionService } from './ingestionService';

const payloadSchema = z.object({
  value: z.coerce.number(),
  timestamp: z.string().optional(),
  unit: z.string().optional(),
  sensorId: z.string().optional(),
});

const TOPIC_SENSORS: Record<string, SensorType> = {
  temperature: 'TEMPERATURE',
  humidity: 'HUMIDITY',
  solar: 'SOLAR_POWER',
  solarpower: 'SOLAR_POWER',
  solar_power: 'SOLAR_POWER',
  battery: 'BATTERY',
  door: 'DOOR',
  cooling: 'COOLING',
  flow: 'FLOW',
  motor_temp: 'MOTOR_TEMP',
  pump_status: 'PUMP_STATUS',
  energy: 'ENERGY',
};

let client: MqttClient | null = null;
let connected = false;

export const mqttService = {
  isConnected: () => connected,

  async init(): Promise<void> {
    if (!env.mqttEnabled) return;
    try {
      client = mqtt.connect(env.mqttUrl, {
        username: env.mqttUsername,
        password: env.mqttPassword,
        clientId: `sunphora-api-${Math.random().toString(16).slice(2, 8)}`,
        reconnectPeriod: 5000,
        connectTimeout: 8000,
      });
      client.on('connect', () => {
        connected = true;
        console.log(`[mqtt] connected to ${env.mqttUrl}`);
        client?.subscribe(`${env.mqttTopicPrefix}/+/sensors/+`, { qos: 1 });
        client?.subscribe(`${env.mqttTopicPrefix}/+/status`, { qos: 1 });
      });
      client.on('close', () => {
        connected = false;
      });
      client.on('error', (error) => {
        connected = false;
        console.error('[mqtt] error', error.message);
      });
      client.on('message', (topic, message) => {
        this.handleMessage(topic, message.toString()).catch((error) => {
          console.error('[mqtt] message handling failed', error);
        });
      });
    } catch (error) {
      console.error('[mqtt] failed to initialise', error);
    }
  },

  async handleMessage(topic: string, raw: string): Promise<void> {
    const parts = topic.split('/');
    if (parts.length < 4) return;
    const [, installationKey, category, sensorName] = parts;
    if (category !== 'sensors') return;
    const sensorType = TOPIC_SENSORS[sensorName];
    if (!sensorType) {
      console.warn(`[mqtt] unsupported sensor topic ${topic}`);
      return;
    }
    let parsed: z.infer<typeof payloadSchema>;
    try {
      const json = JSON.parse(raw);
      parsed = payloadSchema.parse(typeof json === 'number' ? { value: json } : json);
    } catch {
      console.warn(`[mqtt] invalid payload on ${topic}`);
      return;
    }
    const installation = await InstallationModel.findOne({
      $or: [{ code: installationKey.toUpperCase() }, ...(installationKey.match(/^[a-f0-9]{24}$/i) ? [{ _id: installationKey }] : [])],
    }).lean();
    if (!installation || !installation.active) {
      console.warn(`[mqtt] unknown or inactive installation ${installationKey}`);
      return;
    }
    const recordedAt = parsed.timestamp ? new Date(parsed.timestamp) : new Date();
    if (Number.isNaN(recordedAt.getTime()) || recordedAt.getTime() > Date.now() + 60000) {
      console.warn(`[mqtt] rejected invalid timestamp on ${topic}`);
      return;
    }
    const reading: IncomingReading = {
      sensorType,
      value: parsed.value,
      unit: parsed.unit,
      recordedAt,
      meta: { transport: 'MQTT', topic },
    };
    await ingestionService.ingest(String(installation._id), [reading], { source: 'HARDWARE' });
  },

  publishReadings(installationId: string, readings: IncomingReading[]): void {
    if (!client || !connected) return;
    for (const reading of readings) {
      const topic = `${env.mqttTopicPrefix}/${installationId}/sensors/${reading.sensorType.toLowerCase()}`;
      client.publish(
        topic,
        JSON.stringify({ value: reading.value, timestamp: (reading.recordedAt ?? new Date()).toString(), unit: reading.unit }),
        { qos: 1 },
      );
    }
  },

  async close(): Promise<void> {
    if (client) {
      await client.endAsync();
      client = null;
      connected = false;
    }
  },
};
