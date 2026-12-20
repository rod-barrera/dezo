import { Training } from "./features/Training";
import { consumedMeal } from "./meals";
import { MacroDecimals } from './features/macroDisplay'
import { Apple, Bookmark, CalendarDays, UserRound } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { backupPlanningSummary, createBackup, readBackup, type Backup } from "./backup";
import { AppDialog } from "./features/AppDialog";
import { Diary } from "./features/Diary";
import { DiaryCorrectionReview } from "./features/DiaryCorrectionDialogs";
import { Foods } from "./features/Foods";
import { Profile } from "./features/Profile";
import { SavedMeals } from "./features/SavedMeals";
import { SectionSwitcher } from "./features/SectionSwitcher";
import { useDiaryCorrection } from "./features/useDiaryCorrection";
import { recentDiaryFoods, todayKey, type AppData, type UpdateData } from "./model";
import { loadData, saveData } from "./storage";

const pages = [
  { id: "diary", label: "Diario", icon: CalendarDays },
  { id: "foods", label: "Alimentos", icon: Apple },
  { id: "saved", label: "Guardadas", icon: Bookmark },
  { id: "profile", label: "Perfil", icon: UserRound },
] as const;

type Page = (typeof pages)[number]["id"];
type Notice = { text: string; error?: boolean };

const backupDate = new Intl.DateTimeFormat("es-CL", { dateStyle: "long", timeStyle: "short" });

function RestoreDialog({ backup, onClose, onRestore }: {
  backup: Backup;
  onClose: () => void;
  onRestore: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { adjustedDates, planDates } = backupPlanningSummary(backup.data);

  async function confirm() {
    setBusy(true);
    setFailed(false);
    try {
      await onRestore();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <AppDialog title="Restaurar respaldo" className="restore-dialog" onClose={onClose} closeDisabled={busy}>
      <div className="stack">
        <p className="muted">{backupDate.format(new Date(backup.exportedAt))}</p>
        <dl className="restore-summary">
          <div><dt>Alimentos</dt><dd>{backup.data.foods.length}</dd></div>
          <div><dt>Comidas</dt><dd>{backup.data.meals.length}</dd></div>
          {!!backup.data.supplements?.intakes.length && <div><dt>Tomas de suplementos</dt><dd>{backup.data.supplements.intakes.length}</dd></div>}
          <div><dt>Guardadas</dt><dd>{backup.data.templates.length}</dd></div>
          <div><dt>Fechas con metas o ajustes</dt><dd>{adjustedDates}</dd></div>
          {planDates > 0 && <div><dt>Vigencias de programación</dt><dd>{planDates}</dd></div>}
          {backup.data.training && <div><dt>Sesiones</dt><dd>{Object.keys(backup.data.training.sessions).length}</dd></div>}
        </dl>
        <p>Este respaldo reemplazará los datos de Alimentación y Entrenamiento de esta instalación.</p>
        {failed && <p role="alert">No se pudo restaurar. Inténtalo otra vez.</p>}
        <div className="restore-actions">
          <button className="button quiet" type="button" onClick={onClose} disabled={busy}>Cancelar</button>
          <button className="button primary" type="button" onClick={() => void confirm()} disabled={busy}>
            {busy ? "Restaurando…" : "Restaurar respaldo"}
          </button>
        </div>
      </div>
    </AppDialog>
  );
}

export function App() {
  const [training, setTraining] = useState(false);
  const [trainingHome, setTrainingHome] = useState(0);
  const [page, setPage] = useState<Page>("diary");
  const [date, setDate] = useState(todayKey);
  const [data, setData] = useState<AppData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [backup, setBackup] = useState<Backup | null>(null);
  const [today, setToday] = useState(todayKey);
  const showSaved = data?.diaryPreferences?.showSaved !== false;
  useEffect(() => {
    if (!showSaved && page === 'saved') setPage('diary');
  }, [showSaved, page]);
  const meals = data?.meals;
  const foods = data?.foods;
  const loggedDates = useMemo(() => new Set(meals?.filter(meal => meal.date <= today && consumedMeal(meal)).map((meal) => meal.date)), [meals, today]);
  const recentFoods = useMemo(() => meals && foods ? recentDiaryFoods(meals, foods, today) : [], [meals, foods, today]);
  const channel = useRef<BroadcastChannel | null>(null);
  const updateRequested = useRef(false);
  const reloadAfterUpdate = useCallback(() => {
    if (!updateRequested.current) return;
    updateRequested.current = false;
    window.location.reload();
  }, []);
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({ onNeedReload: reloadAfterUpdate });

  useEffect(() => {
    let timer: number;
    function refreshToday() {
      const now = new Date();
      setToday(todayKey(now));
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      window.clearTimeout(timer);
      timer = window.setTimeout(refreshToday, midnight.getTime() - now.getTime());
    }
    refreshToday();
    document.addEventListener("visibilitychange", refreshToday);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshToday);
    };
  }, []);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  useEffect(() => {
    const workers = navigator.serviceWorker;
    if (!workers) return;
    workers.addEventListener("controllerchange", reloadAfterUpdate);
    return () => workers.removeEventListener("controllerchange", reloadAfterUpdate);
  }, [reloadAfterUpdate]);

  async function applyUpdate() {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      updateRequested.current = true;
      if (registration?.waiting) await updateServiceWorker();
      else reloadAfterUpdate();
    } catch {
      updateRequested.current = false;
      setNotice({ text: "No se pudo actualizar Dezo. Intenta otra vez.", error: true });
    }
  }

  const refresh = useCallback(async () => {
    try {
      setData(await loadData());
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("dezo-alimentacion");
      channel.current.onmessage = () => void refresh();
    }
    return () => {
      channel.current?.close();
      channel.current = null;
    };
  }, [refresh]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const update: UpdateData = useCallback(async (change) => {
    try {
      setData(await saveData(change));
      channel.current?.postMessage("updated");
      return true;
    } catch {
      setNotice({ text: "No se pudo guardar. Revisa los datos e inténtalo otra vez.", error: true });
      return false;
    }
  }, []);
  const correction = useDiaryCorrection(update);

  function goTo(next: Page) {
    if (next === page) window.scrollTo(0, 0);
    else correction.requestExit(() => setPage(next));
  }

  function openDiary(target: string) {
    if (page === "diary" && date === target) return;
    correction.requestExit(() => {
      setDate(target);
      setPage("diary");
      window.scrollTo(0, 0);
    });
  }

  async function exportBackup() {
    try {
      const now = new Date();
      const latest = await loadData();
      const file = new Blob([JSON.stringify(createBackup(latest, now), null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = "dezo-respaldo-" + todayKey(now) + ".json";
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setNotice({ text: "Respaldo preparado." });
    } catch {
      setNotice({ text: "No se pudo exportar el respaldo.", error: true });
    }
  }

  async function selectBackup(file: File) {
    try {
      setBackup(readBackup(await file.text()));
    } catch (error) {
      setNotice({ text: error instanceof Error ? error.message : "No se pudo leer el respaldo.", error: true });
    }
  }

  async function restoreBackup() {
    if (!backup) return;
    if (!(await update(() => backup.data))) throw new Error("No se pudo guardar el respaldo.");
    setTraining(false);
    setBackup(null);
    setDate(todayKey());
    goTo("diary");
    setNotice({ text: "Respaldo restaurado." });
  }

  return (
    <div className="app">
      <header className="app-header">
        <a className="brand" href={import.meta.env.BASE_URL} onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          if (training) { setTrainingHome(n => n + 1); return; }
          const target = todayKey();
          if (page === "diary" && date === target) window.scrollTo(0, 0);
          else openDiary(target);
        }} aria-label="Dezo, ir a Hoy">
          <img className="brand-mark" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width="44" height="44" />
        </a>
        <SectionSwitcher training={training} onChange={next => correction.requestExit(() => {
          setTraining(next);
          window.scrollTo(0, 0);
        })} />
      </header>
      <MacroDecimals value={data?.diaryPreferences?.macroDecimals ?? false}>
      <main className={`app-main${!training && page === "diary" && data && !loadError ? " app-main-diary" : ""}`} id="contenido">
        {needRefresh && (
          <div className="app-update-slot">
            <div className="app-update panel row">
              <p>Hay una versión nueva.</p>
              <button className="button" onClick={() => correction.requestExit(() => void applyUpdate())}>Actualizar</button>
            </div>
          </div>
        )}
        {loadError ? (
          <section className="panel stack" role="alert">
            <h1>No se pudo abrir el diario</h1>
            <p className="muted">Comprueba que el navegador permite guardar datos locales para Dezo.</p>
            <button className="button" type="button" onClick={() => void refresh()}>Reintentar</button>
          </section>
        ) : !data ? (
          <p className="app-loading muted" role="status">Abriendo Dezo…</p>
        ) : training ? (
          <Training trainingType={data.profile?.trainingType} key={trainingHome} data={data.training} today={today} update={update} onExport={exportBackup} onRestore={selectBackup} />
        ) : page === "diary" ? (
          <Diary data={correction.session?.draft ?? data} update={correction.session ? correction.stage : update} date={date} today={today}
            loggedDates={loggedDates} recentFoods={recentFoods} setDate={openDiary} drafting={Boolean(correction.session)}
            changeCount={correction.changes.length} onLeaveDraft={correction.requestExit} onToggleDayLock={() => {
              if (correction.session) correction.requestExit();
              else if (date < today && data.diaryPreferences?.correctPast) correction.begin(data, date);
            }} />
        ) : page === "foods" ? (
          <Foods data={data} update={update} today={today} />
        ) : page === "saved" ? (
          <SavedMeals data={data} update={update} date={date} today={today} recentFoods={recentFoods} onOpenDiary={openDiary} />
        ) : (
          <Profile data={data} update={update} today={today} onExport={exportBackup} onRestore={selectBackup} />
        )}
      </main>
      </MacroDecimals>
      {!training && <nav className="app-nav" aria-label="Secciones de Dezo">
        <div className="app-nav-items">
          {pages.filter(item => showSaved || item.id !== 'saved').map(({ id, label, icon: Icon }) => (
            <button className="nav-button" key={id} type="button" aria-current={page === id ? "page" : undefined} onClick={() => goTo(id)}>
              <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>}
      {notice && <div className="app-toast" role={notice.error ? "alert" : "status"}>{notice.text}</div>}
      {correction.session && correction.review && <DiaryCorrectionReview date={correction.session.date} changes={correction.changes}
        saving={correction.saving} error={correction.error} onSave={() => void correction.save()}
        onContinue={correction.continueEditing} onDiscard={correction.discard} />}
      {backup && <RestoreDialog backup={backup} onClose={() => setBackup(null)} onRestore={restoreBackup} />}
    </div>
  );
}
