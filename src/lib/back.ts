import { useEffect, useRef } from 'react';

// Android'in "geri" tuşu açık pencereyi (form, ayrıntı) kapatsın, uygulamadan çıkmasın.
// Açık pencere varken tarihçeye tek bir kayıt eklenir; geri tuşu en üstteki pencereyi kapatır.
type Entry = { close: () => void; popped: boolean };
const stack: Entry[] = [];
let armed = false;
let ignorePops = 0;
let scheduled = false;

function sync() {
  if (stack.length > 0 && !armed) {
    history.pushState({ balikciSheet: true }, '');
    armed = true;
  } else if (stack.length === 0 && armed) {
    armed = false;
    ignorePops++;
    history.back();
  }
}
function scheduleSync() {
  if (scheduled) return;
  scheduled = true;
  setTimeout(() => {
    scheduled = false;
    sync();
  }, 30);
}

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (ignorePops > 0) {
      ignorePops--;
      return;
    }
    if (!armed) return;
    armed = false;
    const top = stack[stack.length - 1];
    if (top) {
      top.popped = true;
      top.close();
    }
    scheduleSync();
  });
}

export function useBackClose(onClose: () => void) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const entry: Entry = { close: () => ref.current(), popped: false };
    stack.push(entry);
    scheduleSync();
    return () => {
      const i = stack.indexOf(entry);
      if (i >= 0) stack.splice(i, 1);
      scheduleSync();
    };
  }, []);
}

export const anySheetOpen = () => stack.length > 0;
