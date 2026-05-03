'use client'

import { useState, useEffect } from 'react'
import { supabase } from '../src/supabaseClient'
import { Plus, CheckCircle2, Clock, ListTodo, AlertCircle, LayoutDashboard, Calendar, X, Trash2, Pencil, Check, Play, Pause, Paperclip, FileText } from 'lucide-react'

export default function Dashboard() {
  const [activeView, setActiveView] = useState('dashboard')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  
  // State untuk Popup Rincian Tugas
  const [selectedTask, setSelectedTask] = useState<any | null>(null)
  
  // State Form Utama
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [subtasks, setSubtasks] = useState([{ id: '', title: '' }])
  const [file, setFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  
  const [isAddingCategory, setIsAddingCategory] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')

  const [categories, setCategories] = useState<any[]>([])
  const [tasks, setTasks] = useState<any[]>([])

  useEffect(() => {
    fetchCategories()
    fetchTasks()
  }, [])

  const fetchCategories = async () => {
    const { data } = await supabase.from('categories').select('*').order('name')
    if (data) setCategories(data)
  }

  const fetchTasks = async () => {
    const { data } = await supabase
      .from('tasks')
      .select('*, categories(name)')
      .order('created_at', { ascending: false })
    if (data) setTasks(data)
  }

  // --- KELOLA SUBTASK & KATEGORI ---
  const handleAddSubtaskField = () => setSubtasks([...subtasks, { id: '', title: '' }])
  
  const handleSubtaskChange = (index: number, value: string) => {
    const newSubtasks = [...subtasks]
    newSubtasks[index].title = value
    setSubtasks(newSubtasks)
  }
  
  const removeSubtaskField = (index: number) => {
    const newSubtasks = [...subtasks]
    newSubtasks.splice(index, 1)
    setSubtasks(newSubtasks)
  }

  const handleAddNewCategory = async () => {
    if (!newCategoryName.trim()) return
    const { data } = await supabase.from('categories').insert([{ name: newCategoryName }]).select()
    if (data) {
      setCategories([...categories, data[0]])
      setCategoryId(data[0].id)
      setIsAddingCategory(false)
      setNewCategoryName('')
    }
  }

  // --- BUKA FORM MODAL ---
  const openNewTaskModal = () => {
    setEditingTaskId(null)
    setTitle('')
    setDescription('')
    setCategoryId('')
    setDueDate('')
    setFile(null)
    setSubtasks([{ id: '', title: '' }])
    setIsAddingCategory(false)
    setIsModalOpen(true)
  }

  const openEditModal = async (task: any) => {
    // Tutup popup rincian jika sedang terbuka
    setSelectedTask(null) 
    
    setEditingTaskId(task.id)
    setTitle(task.title)
    setDescription(task.description || '')
    setCategoryId(task.category_id || '')
    setDueDate(task.due_date || '')
    setFile(null)
    setIsAddingCategory(false)
    
    const { data: subData } = await supabase.from('subtasks').select('*').eq('task_id', task.id)
    if (subData && subData.length > 0) setSubtasks(subData)
    else setSubtasks([{ id: '', title: '' }])
    
    setIsModalOpen(true)
  }

  // --- SIMPAN TUGAS (DENGAN UPLOAD FILE) ---
  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsUploading(true)

    let fileUrl = null
    
    // Proses Upload File jika ada
    if (file) {
      const fileExt = file.name.split('.').pop()
      const fileName = `${Math.random()}.${fileExt}`
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('task_files')
        .upload(fileName, file)

      if (!uploadError && uploadData) {
        const { data: publicUrlData } = supabase.storage.from('task_files').getPublicUrl(uploadData.path)
        fileUrl = publicUrlData.publicUrl
      }
    }

    const taskPayload: any = {
      title,
      description,
      category_id: categoryId,
      due_date: dueDate,
      status: editingTaskId ? undefined : 'pending' // Jangan ubah status saat edit
    }

    if (fileUrl) taskPayload.file_url = fileUrl // Masukkan URL file ke database

    let currentTaskId = editingTaskId

    if (editingTaskId) {
      await supabase.from('tasks').update(taskPayload).eq('id', editingTaskId)
      await supabase.from('subtasks').delete().eq('task_id', editingTaskId)
    } else {
      const { data } = await supabase.from('tasks').insert([taskPayload]).select()
      if (data) currentTaskId = data[0].id
    }

    if (currentTaskId) {
      const validSubtasks = subtasks.filter(s => s.title.trim() !== '').map(s => ({
        task_id: currentTaskId,
        title: s.title
      }))
      if (validSubtasks.length > 0) await supabase.from('subtasks').insert(validSubtasks)
    }

    setIsUploading(false)
    setIsModalOpen(false)
    fetchTasks()
  }

  // --- AKSI PADA TUGAS ---
  const toggleTaskStatus = async (e: React.MouseEvent, id: string, currentStatus: string) => {
    e.stopPropagation() // Mencegah popup rincian terbuka saat menekan tombol ini
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed'
    setTasks(tasks.map(t => t.id === id ? { ...t, status: newStatus } : t))
    await supabase.from('tasks').update({ status: newStatus }).eq('id', id)
    if (selectedTask?.id === id) setSelectedTask({ ...selectedTask, status: newStatus })
  }

  // Tombol Play / Pause
  const toggleProgress = async (e: React.MouseEvent, id: string, currentStatus: string) => {
    e.stopPropagation()
    const newStatus = currentStatus === 'in_progress' ? 'pending' : 'in_progress'
    setTasks(tasks.map(t => t.id === id ? { ...t, status: newStatus } : t))
    await supabase.from('tasks').update({ status: newStatus }).eq('id', id)
    if (selectedTask?.id === id) setSelectedTask({ ...selectedTask, status: newStatus })
  }

  const deleteTask = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    if (!confirm('Apakah Anda yakin ingin menghapus tugas ini?')) return
    setTasks(tasks.filter(t => t.id !== id))
    await supabase.from('tasks').delete().eq('id', id)
    setSelectedTask(null) // Tutup popup rincian jika tugas dihapus
  }

  // Logika Cerdas Kalender
  const hariIni = new Date()
  hariIni.setHours(0, 0, 0, 0)

  const cekOverdue = (task: any) => {
    if (!task.due_date || task.status === 'completed') return false
    const batasWaktu = new Date(task.due_date)
    batasWaktu.setHours(0, 0, 0, 0)
    return batasWaktu < hariIni
  }

  const completedTasks = tasks.filter(t => t.status === 'completed')
  const overdueTasks = tasks.filter(t => cekOverdue(t))
  const pendingTasks = tasks.filter(t => t.status === 'pending' && !cekOverdue(t))
  const inProgressTasks = tasks.filter(t => t.status === 'in_progress' && !cekOverdue(t))

  let displayedTasks = []
  if (activeView === 'dashboard') displayedTasks = tasks.slice(0, 5)
  else if (activeView === 'pending') displayedTasks = pendingTasks
  else if (activeView === 'in_progress') displayedTasks = inProgressTasks
  else if (activeView === 'completed') displayedTasks = completedTasks
  else if (activeView === 'overdue') displayedTasks = overdueTasks

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-300 font-sans">
      
      {/* SIDEBAR */}
      <aside className="w-64 bg-zinc-950 border-r border-zinc-800/50 flex flex-col z-10">
        <div className="p-6 border-b border-zinc-800/50">
          <h1 className="text-xl font-bold text-white tracking-wider flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-zinc-950">
              <CheckCircle2 size={20} />
            </div>
            OBSIDIAN
          </h1>
        </div>
        
        <nav className="flex-1 p-4 space-y-1">
          <p className="text-xs font-semibold text-zinc-500 tracking-widest mb-4 mt-2 px-3">VIEWS</p>
          {[
            { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
            { id: 'pending', label: 'Belum Dikerjakan', icon: <ListTodo size={18} /> },
            { id: 'in_progress', label: 'Dalam Pengerjaan', icon: <Clock size={18} /> },
            { id: 'completed', label: 'Sudah Selesai', icon: <CheckCircle2 size={18} /> },
            { id: 'overdue', label: 'Terlewat Batas', icon: <AlertCircle size={18} /> }
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all ${
                activeView === item.id 
                  ? 'bg-zinc-800/50 text-white shadow-sm' 
                  : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              {item.icon}
              <span className="text-sm font-medium">{item.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 overflow-y-auto p-8 relative">
        <div className="flex justify-between items-center mb-10">
          <div>
            <h2 className="text-3xl font-bold text-white mb-1">
              {activeView === 'dashboard' ? 'Dashboard Utama' : 
               activeView === 'pending' ? 'Tugas Belum Dikerjakan' :
               activeView === 'in_progress' ? 'Dalam Pengerjaan' :
               activeView === 'completed' ? 'Sudah Selesai' : 'Terlewat Batas'}
            </h2>
            <p className="text-zinc-500 text-sm">Organisasi tugas Anda hari ini.</p>
          </div>
          <button 
            onClick={openNewTaskModal}
            className="bg-emerald-400 text-emerald-950 px-5 py-2.5 rounded-xl font-semibold flex items-center gap-2 hover:bg-emerald-300 transition-all active:scale-95 shadow-lg shadow-emerald-900/20"
          >
            <Plus size={20} />
            New Task
          </button>
        </div>

        {activeView === 'dashboard' && (
          <div className="grid grid-cols-4 gap-6 mb-10">
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 relative overflow-hidden">
              <div className="absolute bottom-0 left-0 w-full h-1 bg-zinc-600"></div>
              <p className="text-xs font-semibold text-zinc-500 tracking-wider mb-2">TOTAL TASKS</p>
              <h3 className="text-4xl font-bold text-white">{tasks.length}</h3>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 relative overflow-hidden">
              <div className="absolute bottom-0 left-0 w-full h-1 bg-amber-400"></div>
              <p className="text-xs font-semibold text-zinc-500 tracking-wider mb-2">IN PROGRESS</p>
              <h3 className="text-4xl font-bold text-amber-400">{inProgressTasks.length}</h3>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 relative overflow-hidden">
              <div className="absolute bottom-0 left-0 w-full h-1 bg-emerald-400"></div>
              <p className="text-xs font-semibold text-zinc-500 tracking-wider mb-2">COMPLETED</p>
              <h3 className="text-4xl font-bold text-emerald-400">{completedTasks.length}</h3>
            </div>
            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 relative overflow-hidden">
              <div className="absolute bottom-0 left-0 w-full h-1 bg-rose-500"></div>
              <p className="text-xs font-semibold text-zinc-500 tracking-wider mb-2">OVERDUE</p>
              <h3 className="text-4xl font-bold text-rose-500">{overdueTasks.length}</h3>
            </div>
          </div>
        )}

        <div>
          <h4 className="text-sm font-semibold text-zinc-500 tracking-widest mb-4">
            {activeView === 'dashboard' ? '5 TUGAS TERBARU' : 'RINCIAN TUGAS'}
          </h4>
          
          <div className="space-y-3">
            {displayedTasks.length === 0 ? (
              <div className="text-center py-10 border border-dashed border-zinc-800 rounded-2xl text-zinc-600">
                Belum ada tugas di kategori ini.
              </div>
            ) : (
              displayedTasks.map((task: any) => (
                <div 
                  key={task.id} 
                  onClick={() => setSelectedTask(task)} // Klik kartu untuk buka popup rincian
                  className={`group bg-zinc-900/50 border rounded-xl p-5 flex items-start gap-4 transition-all cursor-pointer ${task.status === 'completed' ? 'border-zinc-800/50 opacity-60' : 'border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/30'}`}
                >
                  
                  {/* Tombol Checklist */}
                  <button 
                    onClick={(e) => toggleTaskStatus(e, task.id, task.status)}
                    className={`mt-1 w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                      task.status === 'completed' ? 'bg-emerald-500 border-emerald-500 text-zinc-950' : 'border-zinc-600 hover:border-emerald-500 hover:bg-emerald-500/10'
                    }`}
                  >
                    {task.status === 'completed' && <Check size={14} strokeWidth={3} />}
                  </button>

                  <div className="flex-1">
                    <h5 className={`text-lg font-medium mb-1 transition-all ${task.status === 'completed' ? 'text-zinc-500 line-through' : 'text-zinc-100'}`}>
                      {task.title}
                    </h5>
                    
                    <div className="flex items-center gap-3 text-xs mt-2">
                      {task.categories && (
                        <span className="px-2.5 py-1 bg-zinc-800 text-zinc-300 rounded-md font-medium uppercase tracking-wider">
                          {task.categories.name}
                        </span>
                      )}
                      {task.due_date && (
                        <span className={`flex items-center gap-1 ${cekOverdue(task) ? 'text-rose-500 font-semibold' : 'text-zinc-500'}`}>
                          <Calendar size={14} /> {task.due_date}
                        </span>
                      )}
                      {task.file_url && (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <Paperclip size={14} /> Lampiran
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Tombol Start/Pause (Muncul jika belum selesai) */}
                  {task.status !== 'completed' && (
                    <button 
                      onClick={(e) => toggleProgress(e, task.id, task.status)}
                      className={`p-2 rounded-lg transition-colors flex items-center gap-2 text-xs font-semibold border ${
                        task.status === 'in_progress' 
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-500 hover:bg-amber-500/20' 
                          : 'bg-zinc-800/50 border-zinc-700 text-zinc-400 hover:text-white hover:bg-zinc-700'
                      }`}
                    >
                      {task.status === 'in_progress' ? <><Pause size={16} /> Pause</> : <><Play size={16} /> Start</>}
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </main>

      {/* MODAL POPUP: RINCIAN TUGAS (VIEW DETAIL) */}
      {selectedTask && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedTask(null)}>
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-2xl p-8 shadow-2xl flex flex-col sm:flex-row gap-8" onClick={(e) => e.stopPropagation()}>
            
            {/* Bagian Kiri: Informasi Tugas */}
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-4">
                <span className="px-2.5 py-1 bg-zinc-800 text-zinc-300 rounded-md text-xs font-medium uppercase tracking-wider">
                  {selectedTask.categories?.name || 'Tanpa Kategori'}
                </span>
                <span className="flex items-center gap-1 text-zinc-400 text-sm">
                  <Calendar size={14} /> {selectedTask.due_date || 'Tidak ada batas waktu'}
                </span>
              </div>
              
              <h2 className="text-2xl font-bold text-white mb-4 leading-tight">{selectedTask.title}</h2>
              
              <div className="bg-zinc-950 border border-zinc-800/50 rounded-xl p-4 mb-6">
                <h4 className="text-xs font-semibold text-zinc-500 tracking-wider mb-2">DESKRIPSI</h4>
                <p className="text-zinc-300 text-sm whitespace-pre-wrap leading-relaxed">
                  {selectedTask.description || <span className="italic text-zinc-600">Tidak ada deskripsi.</span>}
                </p>
              </div>

              {selectedTask.file_url && (
                <div>
                  <h4 className="text-xs font-semibold text-zinc-500 tracking-wider mb-2">LAMPIRAN</h4>
                  <a href={selectedTask.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 text-emerald-400 px-4 py-2 rounded-xl text-sm transition-colors border border-zinc-700">
                    <FileText size={16} /> Lihat File Lampiran
                  </a>
                </div>
              )}
            </div>

            {/* Garis Pemisah (Divider) */}
            <div className="hidden sm:block w-px bg-zinc-800"></div>

            {/* Bagian Kanan: Aksi / Tombol */}
            <div className="sm:w-48 flex flex-col gap-3">
              <h4 className="text-xs font-semibold text-zinc-500 tracking-wider mb-1">ACTIONS</h4>
              
              <button 
                onClick={(e) => toggleTaskStatus(e, selectedTask.id, selectedTask.status)}
                className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                  selectedTask.status === 'completed' ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700' : 'bg-emerald-500 text-emerald-950 hover:bg-emerald-400'
                }`}
              >
                <CheckCircle2 size={18} />
                {selectedTask.status === 'completed' ? 'Batalkan Selesai' : 'Mark Complete'}
              </button>

              {selectedTask.status !== 'completed' && (
                <button 
                  onClick={(e) => toggleProgress(e, selectedTask.id, selectedTask.status)}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                    selectedTask.status === 'in_progress' ? 'bg-amber-500/20 text-amber-500 hover:bg-amber-500/30' : 'bg-zinc-800 text-white hover:bg-zinc-700'
                  }`}
                >
                  {selectedTask.status === 'in_progress' ? <Pause size={18} /> : <Play size={18} />}
                  {selectedTask.status === 'in_progress' ? 'Pause Task' : 'Start Task'}
                </button>
              )}

              <button 
                onClick={() => openEditModal(selectedTask)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-all"
              >
                <Pencil size={18} /> Edit
              </button>

              <button 
                onClick={(e) => deleteTask(e, selectedTask.id)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 transition-all"
              >
                <Trash2 size={18} /> Delete
              </button>
            </div>

          </div>
        </div>
      )}

      {/* MODAL FORM ADD/EDIT TASK */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-white">
                {editingTaskId ? 'Edit Tugas' : 'Buat Tugas Baru'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-zinc-500 hover:text-white transition-colors">
                <X size={24} />
              </button>
            </div>

            {/* WAJIB DIISI (REQUIRED) diterapkan pada tag form ini */}
            <form onSubmit={handleSubmitTask} className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-zinc-500 tracking-wider mb-2">JUDUL TUGAS *</label>
                {/* Atribut 'required' memaksa user mengisi kolom ini */}
                <input required type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 focus:outline-none focus:border-emerald-500" placeholder="Apa yang perlu diselesaikan?" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-500 tracking-wider mb-2">DESKRIPSI</label>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 h-24 resize-none focus:outline-none focus:border-emerald-500" placeholder="Tambahkan detail lebih lanjut..." />
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 tracking-wider mb-2">KATEGORI *</label>
                  {!isAddingCategory ? (
                    <div className="space-y-2">
                      {/* Atribut 'required' ditambahkan */}
                      <select required value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 focus:outline-none focus:border-emerald-500 appearance-none">
                        <option value="">Pilih Kategori...</option>
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>{cat.name}</option>
                        ))}
                      </select>
                      <button type="button" onClick={() => setIsAddingCategory(true)} className="text-xs text-emerald-400 hover:text-emerald-300 font-medium">
                        + Buat Kategori Baru
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input type="text" value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder="Nama Kategori..." className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500" autoFocus />
                      <button type="button" onClick={handleAddNewCategory} className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 rounded-xl text-sm transition-colors">Simpan</button>
                      <button type="button" onClick={() => setIsAddingCategory(false)} className="text-zinc-500 hover:text-white px-2"><X size={16}/></button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-500 tracking-wider mb-2">BATAS WAKTU *</label>
                  {/* Atribut 'required' ditambahkan */}
                  <input 
                    required
                    type="date" 
                    value={dueDate} 
                    onChange={(e) => setDueDate(e.target.value)} 
                    style={{ colorScheme: 'dark' }}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 focus:outline-none focus:border-emerald-500" 
                  />
                </div>

                {/* AREA UPLOAD FILE BARU */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-500 tracking-wider mb-2">LAMPIRAN FILE</label>
                  <div className="flex items-center justify-center w-full">
                    <label className="flex flex-col items-center justify-center w-full h-20 border-2 border-zinc-800 border-dashed rounded-xl cursor-pointer bg-zinc-950 hover:bg-zinc-900 transition-colors">
                      <div className="flex flex-col items-center justify-center pt-5 pb-6">
                        <Paperclip className="w-6 h-6 mb-2 text-zinc-500" />
                        <p className="text-xs text-zinc-400">
                          {file ? <span className="text-emerald-400 font-medium">{file.name}</span> : 'Klik untuk upload lampiran (opsional)'}
                        </p>
                      </div>
                      <input type="file" className="hidden" onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)} />
                    </label>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-500 tracking-wider mb-2 mt-4">SUBTASK</label>
                <div className="space-y-2 mb-3">
                  {subtasks.map((sub, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <input type="text" value={sub.title} onChange={(e) => handleSubtaskChange(idx, e.target.value)} className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500" placeholder={`Langkah kecil ${idx + 1}...`} />
                      {subtasks.length > 1 && (
                        <button type="button" onClick={() => removeSubtaskField(idx)} className="text-zinc-600 hover:text-rose-500 px-1 transition-colors"><X size={18} /></button>
                      )}
                    </div>
                  ))}
                </div>
                <button type="button" onClick={handleAddSubtaskField} className="text-sm text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors font-medium">
                  <Plus size={16} /> Tambah Subtask
                </button>
              </div>

              <div className="pt-4 flex gap-3 justify-end border-t border-zinc-800/50">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 rounded-xl font-medium text-zinc-400 hover:bg-zinc-800 transition-colors">Batal</button>
                <button type="submit" disabled={isUploading} className="bg-emerald-400 text-emerald-950 px-6 py-2.5 rounded-xl font-bold hover:bg-emerald-300 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed">
                  {isUploading ? 'Menyimpan...' : editingTaskId ? 'Simpan Perubahan' : 'Simpan Tugas'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}