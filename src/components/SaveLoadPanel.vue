<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { SnapshotState } from '../../shared/types';
import {
  downloadCloudSave,
  loadFromSlot,
  loadSnapshot,
  removeSlot,
  saveToSlot,
  toast,
  ui,
  uploadCloudSave,
} from '../engine/useGame';
import { loadAuto, loadSnapshotRaw, SAVE_SLOTS } from '../engine/storage';
import { serverFeaturesEnabled } from '../engine/runtime';

const mode = computed(() => ui.saveLoadMode);
const tab = ref<'local' | 'cloud'>('local');
const slots = ref<(SnapshotState | null)[]>([]);
const autoSnap = ref<SnapshotState | null>(null);

const busy = ref(false);
const cloudCode = ref('');
const inputCode = ref('');
const cloudMsg = ref('');
const errorMsg = ref('');

function refresh(): void {
  slots.value = Array.from({ length: SAVE_SLOTS }, (_, i) => loadSnapshotRaw(i + 1));
  autoSnap.value = loadAuto();
}

onMounted(refresh);

function close(): void {
  ui.showSaveLoad = false;
}

function clickSlot(n: number, snap: SnapshotState | null): void {
  if (mode.value === 'save') {
    if (saveToSlot(n)) refresh();
    return;
  }
  if (!snap) {
    toast(`存档 ${n} 是空的`);
    return;
  }
  if (loadFromSlot(n)) close();
}

function clickAuto(): void {
  if (!autoSnap.value) return;
  if (loadSnapshot(autoSnap.value)) close();
}

function remove(n: number): void {
  removeSlot(n);
  refresh();
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
}

function selectAll(e: Event): void {
  const el = e.target as HTMLInputElement;
  el.select();
}

function onCodeInput(e: Event): void {
  const raw = (e.target as HTMLInputElement).value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  inputCode.value = raw;
  (e.target as HTMLInputElement).value = raw;
}

async function upload(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  errorMsg.value = '';
  cloudMsg.value = '';
  cloudCode.value = '';
  try {
    cloudCode.value = await uploadCloudSave();
    cloudMsg.value = '上传成功！记下这个 8 位存档码：';
  } catch (e) {
    errorMsg.value = (e as Error).message || '上传失败';
  } finally {
    busy.value = false;
  }
}

async function loadCloud(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  errorMsg.value = '';
  try {
    const snap = await downloadCloudSave(inputCode.value);
    if (loadSnapshot(snap)) close();
  } catch (e) {
    errorMsg.value = (e as Error).message || '读取失败';
  } finally {
    busy.value = false;
  }
}

async function copyCode(): Promise<void> {
  const text = cloudCode.value;
  if (!text) return;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      toast('存档码已复制');
      return;
    }
  } catch {
    /* 走降级复制 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    toast(ok ? '存档码已复制' : '复制失败，请手动记下');
  } catch {
    toast('复制失败，请手动记下');
  }
}
</script>

<template>
  <div class="modal-mask" @click.self.stop="ui.showSaveLoad = false">
    <div class="modal-panel sheet-panel save-panel" @click.stop>
      <div class="modal-head">
        <div>
          <div class="modal-eyebrow">{{ mode === 'save' ? 'SAVE' : 'LOAD' }}</div>
          <h2 class="modal-title">{{ mode === 'save' ? '存档' : '读档' }}</h2>
        </div>
        <button class="close-btn" @click.stop="ui.showSaveLoad = false">✕</button>
      </div>

      <div class="tab-row">
        <button class="tab-btn" :class="{ active: tab === 'local' }" @click.stop="tab = 'local'">本地</button>
        <button
          v-if="serverFeaturesEnabled"
          class="tab-btn"
          :class="{ active: tab === 'cloud' }"
          @click.stop="tab = 'cloud'"
        >
          云端存档码
        </button>
      </div>

      <div v-if="tab === 'local'" class="save-body">
        <button
          v-if="mode === 'load' && autoSnap"
          class="save-card auto-card"
          @click.stop="clickAuto"
        >
          <div class="save-card-top">
            <span class="save-slot">自动存档</span>
            <span class="save-time">{{ formatTime(autoSnap.savedAt) }}</span>
          </div>
          <div class="save-text">{{ autoSnap.preview.text }}</div>
          <div class="save-chapter">{{ autoSnap.preview.chapter }} · {{ autoSnap.playerName }}</div>
        </button>

        <div class="slot-grid">
          <div v-for="(snap, idx) in slots" :key="idx" class="slot-wrap">
            <button class="save-card" :class="{ empty: !snap }" @click.stop="clickSlot(idx + 1, snap)">
              <div class="save-card-top">
                <span class="save-slot">存档 {{ idx + 1 }}</span>
                <span v-if="snap" class="save-time">{{ formatTime(snap.savedAt) }}</span>
              </div>
              <template v-if="snap">
                <div class="save-text">{{ snap.preview.text }}</div>
                <div class="save-chapter">{{ snap.preview.chapter }} · {{ snap.playerName }}</div>
              </template>
              <span v-else class="save-empty-text">
                {{ mode === 'save' ? '点击存入当前进度' : '空存档位' }}
              </span>
            </button>
            <button
              v-if="snap"
              class="slot-del"
              title="删除存档"
              @click.stop="remove(idx + 1)"
            >
              ×
            </button>
          </div>
        </div>
        <p class="hint-line">
          {{ mode === 'save' ? '点击存档位会覆盖原有内容。' : '点击存档读取进度。' }}
        </p>
      </div>

      <div v-else class="save-body cloud-body">
        <template v-if="mode === 'save'">
          <p class="cloud-desc">
            把当前进度上传到服务器，会得到一个 8 位存档码。在任何设备的「读档 → 云端存档码」里输入它，就能接着玩。
          </p>
          <button class="btn btn-primary block" :disabled="busy" @click.stop="upload">
            {{ busy ? '上传中…' : '上传当前进度' }}
          </button>
          <div v-if="cloudCode" class="code-box">
            <div class="code-label">{{ cloudMsg }}</div>
            <div class="code-value-row">
              <input
                class="code-input"
                readonly
                :value="cloudCode"
                @focus="selectAll"
              />
              <button class="btn btn-paper" @click.stop="copyCode">复制</button>
            </div>
            <p class="hint-line">请截图或抄下存档码；存档码相当于这份存档的钥匙。</p>
          </div>
        </template>
        <template v-else>
          <p class="cloud-desc">输入之前保存的 8 位存档码，读取服务器上的进度。</p>
          <div class="code-value-row">
            <input
              class="code-input"
              :value="inputCode"
              maxlength="8"
              placeholder="例如 K7MPQ2XW"
              autocomplete="off"
              autocapitalize="characters"
              @input="onCodeInput"
            />
            <button
              class="btn btn-primary"
              :disabled="busy || inputCode.length !== 8"
              @click.stop="loadCloud"
            >
              {{ busy ? '读取中…' : '读取' }}
            </button>
          </div>
        </template>
        <p v-if="errorMsg" class="error-line">{{ errorMsg }}</p>
      </div>
    </div>
  </div>
</template>
