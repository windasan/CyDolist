'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { supabase } from '../src/supabaseClient'
import { 
  Plus, 
  CheckCircle2, 
  Clock, 
  ListTodo, 
  AlertCircle, 
  LayoutDashboard, 
  Calendar, 
  X, 
  Trash2, 
  Pencil, 
  Check, 
  Play, 
  Pause, 
  Paperclip, 
  FileText,
  Menu,
  LogOut,
  Settings
} from 'lucide-react'

// ==========================================
// TYPE DEFINITIONS
// ==========================================
// Using strict TypeScript interfaces instead of 'any' is crucial 
// for full-stack applications to avoid unexpected runtime bugs.

export interface Category {
  id: string
  name: string
  created_at?: string
}

export interface Subtask {
  id: string
  task_id?: string
  title: string
  is_completed?: boolean
  created_at?: string
}

export interface Task {
  id: string
  title: string
  description: string | null
  category_id: string | null
  due_date: string | null
  status: 'pending' | 'in_progress' | 'completed' | string
  file_url: string | null
  created_at?: string
  categories?: {
    name: string
  }
}

// ==========================================
// MAIN COMPONENT
// ==========================================

export default function Dashboard() {
  // ------------------------------------------
  // STATE MANAGEMENT
  // ------------------------------------------
  
  // Navigation & View States
  const [activeView, setActiveView] = useState<string>('dashboard')
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false)
  
  // Modal States
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false)
  const [selectedTask, setSelectedTask] = useState<Task | null>(null)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  
  // Data States
  const [categories, setCategories] = useState<Category[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  
  // Form States
  const [title, setTitle] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [categoryId, setCategoryId] = useState<string>('')
  const [dueDate, setDueDate] = useState<string>('')
  const [subtasks, setSubtasks] = useState<Subtask[]>([{ id: '', title: '' }])
  const [file, setFile] = useState<File | null>(null)
  
  // UI Interaction States
  const [isUploading, setIsUploading] = useState<boolean>(false)
  const [isAddingCategory, setIsAddingCategory] = useState<boolean>(false)
  const [newCategoryName, setNewCategoryName] = useState<string>('')

  // ------------------------------------------
  // LIFECYCLE & DATA FETCHING
  // ------------------------------------------

  const fetchCategories = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('*')
        .order('name')
      
      if (error) throw error
      if (data) setCategories(data)
    } catch (error) {
      console.error('Error fetching categories:', error)
    }
  }, [])

  const fetchTasks = useCallback(async () => {
    setIsLoading(true)
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*, categories(name)')
        .order('created_at', { ascending: false })
      
      if (error) throw error
      if (data) setTasks(data)
    } catch (error) {
      console.error('Error fetching tasks:', error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchCategories()
    fetchTasks()
  }, [fetchCategories, fetchTasks])

  // ------------------------------------------
  // SUBTASK & CATEGORY HANDLERS
  // ------------------------------------------

  const handleAddSubtaskField = () => {
    setSubtasks([...subtasks, { id: '', title: '' }])
  }
  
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
    
    try {
      const { data, error } = await supabase
        .from('categories')
        .insert([{ name: newCategoryName }])
        .select()
        
      if (error) throw error
      
      if (data && data.length > 0) {
        setCategories([...categories, data[0]])
        setCategoryId(data[0].id)
        setIsAddingCategory(false)
        setNewCategoryName('')
      }
    } catch (error) {
      console.error('Error adding category:', error)
      alert('Failed to add category. Please try again.')
    }
  }

  // ------------------------------------------
  // MODAL HANDLERS
  // ------------------------------------------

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
    setIsMobileMenuOpen(false) // Close mobile menu if open
  }

  const openEditModal = async (task: Task) => {
    // Close detail popup if it's currently open
    setSelectedTask(null) 
    
    setEditingTaskId(task.id)
    setTitle(task.title)
    setDescription(task.description || '')
    setCategoryId(task.category_id || '')
    setDueDate(task.due_date || '')
    setFile(null)
    setIsAddingCategory(false)
    
    try {
      const { data: subData, error } = await supabase
        .from('subtasks')
        .select('*')
        .eq('task_id', task.id)
        
      if (error) throw error
      
      if (subData && subData.length > 0) {
        setSubtasks(subData)
      } else {
        setSubtasks([{ id: '', title: '' }])
      }
    } catch (error) {
      console.error('Error fetching subtasks:', error)
      setSubtasks([{ id: '', title: '' }])
    }
    
    setIsModalOpen(true)
  }

  // ------------------------------------------
  // FORM SUBMISSION (WITH FILE UPLOAD)
  // ------------------------------------------

  const handleSubmitTask = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Basic validation
    if (!title.trim()) {
      alert('Task title is required!')
      return
    }
    
    setIsUploading(true)

    try {
      let fileUrl: string | null = null
      
      // Process File Upload if a file is selected
      if (file) {
        const fileExt = file.name.split('.').pop()
        const fileName = `task_${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`
        
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from('task_files')
          .upload(fileName, file)

        if (uploadError) throw uploadError

        if (uploadData) {
          const { data: publicUrlData } = supabase.storage
            .from('task_files')
            .getPublicUrl(uploadData.path)
            
          fileUrl = publicUrlData.publicUrl
        }
      }

      // Prepare payload based on interface
      const taskPayload: Partial<Task> = {
        title,
        description: description || null,
        category_id: categoryId || null,
        due_date: dueDate || null,
      }

      // Only set status for new tasks
      if (!editingTaskId) {
        taskPayload.status = 'pending'
      }

      // Include file URL if uploaded
      if (fileUrl) {
        taskPayload.file_url = fileUrl
      }

      let currentTaskId = editingTaskId

      if (editingTaskId) {
        // Update existing task
        const { error: updateError } = await supabase
          .from('tasks')
          .update(taskPayload)
          .eq('id', editingTaskId)
          
        if (updateError) throw updateError
        
        // Wipe old subtasks and replace with new ones
        await supabase
          .from('subtasks')
          .delete()
          .eq('task_id', editingTaskId)
          
      } else {
        // Insert new task
        const { data, error: insertError } = await supabase
          .from('tasks')
          .insert([taskPayload])
          .select()
          
        if (insertError) throw insertError
        if (data) currentTaskId = data[0].id
      }

      // Handle Subtasks insertion
      if (currentTaskId) {
        const validSubtasks = subtasks
          .filter(s => s.title.trim() !== '')
          .map(s => ({
            task_id: currentTaskId,
            title: s.title
          }))
          
        if (validSubtasks.length > 0) {
          const { error: subtaskError } = await supabase
            .from('subtasks')
            .insert(validSubtasks)
            
          if (subtaskError) throw subtaskError
        }
      }

      // Reset states and refresh
      setIsUploading(false)
      setIsModalOpen(false)
      fetchTasks()
      
    } catch (error) {
      console.error('Error saving task:', error)
      alert('An error occurred while saving the task. Please try again.')
      setIsUploading(false)
    }
  }

  // ------------------------------------------
  // TASK ACTIONS (TOGGLE, DELETE)
  // ------------------------------------------

  const toggleTaskStatus = async (e: React.MouseEvent, id: string, currentStatus: string) => {
    e.stopPropagation() // Prevent opening details modal
    
    const newStatus = currentStatus === 'completed' ? 'pending' : 'completed'
    
    // Optimistic UI update
    setTasks(prevTasks => prevTasks.map(t => t.id === id ? { ...t, status: newStatus } : t))
    if (selectedTask?.id === id) {
      setSelectedTask({ ...selectedTask, status: newStatus })
    }
    
    try {
      const { error } = await supabase
        .from('tasks')
        .update({ status: newStatus })
        .eq('id', id)
        
      if (error) throw error
    } catch (error) {
      console.error('Error updating status:', error)
      // Revert optimistic update on error
      fetchTasks()
    }
  }

  const toggleProgress = async (e: React.MouseEvent, id: string, currentStatus: string) => {
    e.stopPropagation()
    
    const newStatus = currentStatus === 'in_progress' ? 'pending' : 'in_progress'
    
    // Optimistic UI update
    setTasks(prevTasks => prevTasks.map(t => t.id === id ? { ...t, status: newStatus } : t))
    if (selectedTask?.id === id) {
      setSelectedTask({ ...selectedTask, status: newStatus })
    }
    
    try {
      const { error } = await supabase
        .from('tasks')
        .update({ status: newStatus })
        .eq('id', id)
        
      if (error) throw error
    } catch (error) {
      console.error('Error updating progress:', error)
      fetchTasks()
    }
  }

  const deleteTask = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    
    if (!window.confirm('Are you sure you want to delete this task? This action cannot be undone.')) {
      return
    }
    
    // Optimistic UI update
    setTasks(prevTasks => prevTasks.filter(t => t.id !== id))
    setSelectedTask(null)
    
    try {
      const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', id)
        
      if (error) throw error
    } catch (error) {
      console.error('Error deleting task:', error)
      alert('Failed to delete the task. Please try again.')
      fetchTasks()
    }
  }

  // ------------------------------------------
  // DATA PROCESSING & COMPUTED VALUES
  // ------------------------------------------

  const todayDate = new Date()
  todayDate.setHours(0, 0, 0, 0)

  const checkIsOverdue = (task: Task) => {
    if (!task.due_date || task.status === 'completed') return false
    const dueDateObj = new Date(task.due_date)
    dueDateObj.setHours(0, 0, 0, 0)
    return dueDateObj < todayDate
  }

  // Grouping tasks logically
  const completedTasks = tasks.filter(t => t.status === 'completed')
  const overdueTasks = tasks.filter(t => checkIsOverdue(t))
  const pendingTasks = tasks.filter(t => t.status === 'pending' && !checkIsOverdue(t))
  const inProgressTasks = tasks.filter(t => t.status === 'in_progress' && !checkIsOverdue(t))

  // Determine which tasks to show based on active view
  let displayedTasks: Task[] = []
  
  switch(activeView) {
    case 'dashboard':
      displayedTasks = tasks.slice(0, 5)
      break
    case 'pending':
      displayedTasks = pendingTasks
      break
    case 'in_progress':
      displayedTasks = inProgressTasks
      break
    case 'completed':
      displayedTasks = completedTasks
      break
    case 'overdue':
      displayedTasks = overdueTasks
      break
    default:
      displayedTasks = tasks
  }

  // Configuration for Navigation Links
  const navLinks = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
    { id: 'pending', label: 'Undone', icon: <ListTodo size={18} /> },
    { id: 'in_progress', label: 'On Process', icon: <Clock size={18} /> },
    { id: 'completed', label: 'Complete', icon: <CheckCircle2 size={18} /> },
    { id: 'overdue', label: 'Overdue', icon: <AlertCircle size={18} /> }
  ]

  // ==========================================
  // RENDER HELPERS
  // ==========================================

  const renderSidebarContent = () => (
    <>
      <div className="p-6 border-b border-zinc-800/50 flex items-center justify-between">
        <h1 className="text-xl font-bold text-white tracking-wider flex items-center gap-3">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-zinc-950 shadow-lg shadow-emerald-500/20">
            <CheckCircle2 size={20} />
          </div>
          CYDOLIS
        </h1>
        {/* Mobile Close Button inside Sidebar */}
        <button 
          className="md:hidden text-zinc-400 hover:text-white"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <X size={24} />
        </button>
      </div>
      
      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        <p className="text-xs font-semibold text-zinc-500 tracking-widest mb-4 mt-2 px-3">
          VIEWS
        </p>
        {navLinks.map((item) => (
          <button
            key={item.id}
            onClick={() => {
              setActiveView(item.id)
              setIsMobileMenuOpen(false) // Auto close on mobile after selection
            }}
            className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 ${
              activeView === item.id 
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-sm' 
                : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'
            }`}
          >
            {item.icon}
            <span className="text-sm font-medium tracking-wide">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Footer Area of Sidebar for aesthetics */}
      <div className="p-4 border-t border-zinc-800/50">
        {/* <button className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900 transition-all duration-200">
          <Settings size={18} />
          <span className="text-sm font-medium">Settings</span>
        </button>
        <button className="w-full flex items-center gap-3 px-3 py-3 mt-2 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-all duration-200">
          <LogOut size={18} />
          <span className="text-sm font-medium">Sign Out</span>
        </button> */}
      </div>
    </>
  )

  // ==========================================
  // MAIN RENDER
  // ==========================================

  return (
    <div className="flex h-screen bg-zinc-950 text-zinc-300 font-sans overflow-hidden">
      
      {/* ------------------------------------------ */}
      {/* MOBILE NAVIGATION OVERLAY */}
      {/* ------------------------------------------ */}
      {/* Bug 1 Fix: Overlay logic for mobile screens */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-sm z-40 md:hidden transition-opacity"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* ------------------------------------------ */}
      {/* SIDEBAR (Responsive) */}
      {/* ------------------------------------------ */}
      <aside 
        className={`fixed inset-y-0 left-0 w-72 bg-zinc-950 border-r border-zinc-800/50 flex flex-col z-50 transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${
          isMobileMenuOpen ? 'translate-x-0 shadow-2xl shadow-emerald-900/20' : '-translate-x-full'
        }`}
      >
        {renderSidebarContent()}
      </aside>

      {/* ------------------------------------------ */}
      {/* MAIN CONTENT AREA */}
      {/* ------------------------------------------ */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative w-full">
        
        {/* Mobile Header Toolbar */}
        <div className="md:hidden flex items-center justify-between p-4 border-b border-zinc-800/50 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-zinc-950 shadow-md shadow-emerald-500/20">
              <CheckCircle2 size={18} />
            </div>
            <h1 className="font-bold text-white tracking-widest text-lg">CYDOLIS</h1>
          </div>
          <button 
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-2 bg-zinc-900 rounded-lg text-zinc-300 hover:text-white border border-zinc-800 active:scale-95 transition-transform"
          >
            <Menu size={24} />
          </button>
        </div>

        {/* Scrollable Main Workspace */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8 w-full scroll-smooth">
          
          {/* Header Section */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8 md:mb-10">
            <div>
              <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-2 tracking-tight">
                {activeView === 'dashboard' ? 'Main Dashboard' : 
                 activeView === 'pending' ? 'Unfinished Tasks' :
                 activeView === 'in_progress' ? 'Tasks On Progress' :
                 activeView === 'completed' ? 'Completed Tasks' : 'Overdue Tasks'}
              </h2>
              <p className="text-zinc-500 text-sm md:text-base font-medium">
                Cyborged Task Manager & Productivity Hub
              </p>
            </div>
            
            <button 
              onClick={openNewTaskModal}
              className="w-full md:w-auto bg-emerald-500 text-emerald-950 px-6 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-400 transition-all active:scale-95 shadow-lg shadow-emerald-900/30"
            >
              <Plus size={20} strokeWidth={3} />
              New Task
            </button>
          </div>

          {/* Metric Cards (Dashboard View Only) */}
          {activeView === 'dashboard' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mb-10">
              {/* Metric 1 */}
              <div className="bg-zinc-900/80 backdrop-blur-sm border border-zinc-800 rounded-2xl p-5 md:p-6 relative overflow-hidden group hover:border-zinc-700 transition-colors">
                <div className="absolute bottom-0 left-0 w-full h-1 bg-zinc-600 transition-all group-hover:h-1.5"></div>
                <p className="text-[10px] md:text-xs font-bold text-zinc-500 tracking-widest mb-2">TOTAL TASKS</p>
                <h3 className="text-3xl md:text-4xl font-black text-white">{tasks.length}</h3>
              </div>
              
              {/* Metric 2 */}
              <div className="bg-zinc-900/80 backdrop-blur-sm border border-zinc-800 rounded-2xl p-5 md:p-6 relative overflow-hidden group hover:border-zinc-700 transition-colors">
                <div className="absolute bottom-0 left-0 w-full h-1 bg-amber-500 transition-all group-hover:h-1.5 shadow-[0_0_15px_rgba(245,158,11,0.5)]"></div>
                <p className="text-[10px] md:text-xs font-bold text-zinc-500 tracking-widest mb-2">IN PROGRESS</p>
                <h3 className="text-3xl md:text-4xl font-black text-amber-500">{inProgressTasks.length}</h3>
              </div>
              
              {/* Metric 3 */}
              <div className="bg-zinc-900/80 backdrop-blur-sm border border-zinc-800 rounded-2xl p-5 md:p-6 relative overflow-hidden group hover:border-zinc-700 transition-colors">
                <div className="absolute bottom-0 left-0 w-full h-1 bg-emerald-500 transition-all group-hover:h-1.5 shadow-[0_0_15px_rgba(16,185,129,0.5)]"></div>
                <p className="text-[10px] md:text-xs font-bold text-zinc-500 tracking-widest mb-2">COMPLETED</p>
                <h3 className="text-3xl md:text-4xl font-black text-emerald-500">{completedTasks.length}</h3>
              </div>
              
              {/* Metric 4 */}
              <div className="bg-zinc-900/80 backdrop-blur-sm border border-zinc-800 rounded-2xl p-5 md:p-6 relative overflow-hidden group hover:border-zinc-700 transition-colors">
                <div className="absolute bottom-0 left-0 w-full h-1 bg-rose-500 transition-all group-hover:h-1.5 shadow-[0_0_15px_rgba(244,63,94,0.5)]"></div>
                <p className="text-[10px] md:text-xs font-bold text-zinc-500 tracking-widest mb-2">OVERDUE</p>
                <h3 className="text-3xl md:text-4xl font-black text-rose-500">{overdueTasks.length}</h3>
              </div>
            </div>
          )}

          {/* Task List Section */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <h4 className="text-xs md:text-sm font-bold text-zinc-500 tracking-widest uppercase">
                {activeView === 'dashboard' ? 'Recent 5 Tasks' : 'Task Details Directory'}
              </h4>
              <span className="text-xs font-medium text-zinc-600 bg-zinc-900 px-3 py-1 rounded-full border border-zinc-800">
                {displayedTasks.length} Items
              </span>
            </div>
            
            <div className="space-y-4">
              {isLoading ? (
                // Loading Skeleton UI
                [1, 2, 3].map(i => (
                  <div key={i} className="animate-pulse bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5 flex items-start gap-4 h-24">
                    <div className="w-6 h-6 rounded-full bg-zinc-800 shrink-0"></div>
                    <div className="flex-1 space-y-3">
                      <div className="h-5 bg-zinc-800 rounded w-1/3"></div>
                      <div className="h-4 bg-zinc-800 rounded w-1/4"></div>
                    </div>
                  </div>
                ))
              ) : displayedTasks.length === 0 ? (
                // Empty State UI
                <div className="text-center py-16 px-4 border-2 border-dashed border-zinc-800 rounded-3xl bg-zinc-900/20">
                  <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-4 border border-zinc-800">
                    <ListTodo className="text-zinc-600" size={24} />
                  </div>
                  <h3 className="text-lg font-bold text-zinc-300 mb-2">No tasks found here</h3>
                  <p className="text-zinc-500 text-sm max-w-sm mx-auto">
                    You currently have no tasks in this category. Click the "New Task" button to start populating your board.
                  </p>
                </div>
              ) : (
                // Render Actual Task List
                displayedTasks.map((task: Task) => (
                  <div 
                    key={task.id} 
                    onClick={() => setSelectedTask(task)}
                    className={`group bg-zinc-900/40 backdrop-blur-sm border rounded-2xl p-4 md:p-5 flex flex-col md:flex-row items-start md:items-center gap-4 transition-all duration-200 cursor-pointer hover:shadow-xl hover:shadow-black/50 ${
                      task.status === 'completed' 
                        ? 'border-zinc-800/50 opacity-50 hover:opacity-100' 
                        : 'border-zinc-800 hover:border-zinc-600 hover:bg-zinc-800/40'
                    }`}
                  >
                    
                    <div className="flex w-full md:w-auto items-start gap-4">
                      {/* Checkbox Toggle Button */}
                      <button 
                        onClick={(e) => toggleTaskStatus(e, task.id, task.status)}
                        className={`mt-1 md:mt-0 w-6 h-6 md:w-7 md:h-7 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
                          task.status === 'completed' 
                            ? 'bg-emerald-500 border-emerald-500 text-emerald-950 scale-110 shadow-[0_0_10px_rgba(16,185,129,0.3)]' 
                            : 'border-zinc-600 hover:border-emerald-500 hover:bg-emerald-500/10'
                        }`}
                      >
                        {task.status === 'completed' && <Check size={14} strokeWidth={4} />}
                      </button>

                      {/* Task Info Area */}
                      <div className="flex-1 min-w-0">
                        <h5 className={`text-base md:text-lg font-bold mb-1.5 transition-all truncate ${
                          task.status === 'completed' ? 'text-zinc-500 line-through' : 'text-zinc-100'
                        }`}>
                          {task.title}
                        </h5>
                        
                        <div className="flex flex-wrap items-center gap-2 md:gap-3 text-xs">
                          {task.categories && (
                            <span className="px-2.5 py-1 bg-zinc-800 text-zinc-300 rounded-md font-bold uppercase tracking-wider border border-zinc-700/50">
                              {task.categories.name}
                            </span>
                          )}
                          {task.due_date && (
                            <span className={`flex items-center gap-1.5 px-2 py-1 rounded-md bg-zinc-900 border ${
                              checkIsOverdue(task) 
                                ? 'text-rose-400 border-rose-500/30 font-bold' 
                                : 'text-zinc-400 border-zinc-800 font-medium'
                            }`}>
                              <Calendar size={12} /> {task.due_date}
                            </span>
                          )}
                          {task.file_url && (
                            <span className="flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-md font-medium">
                              <Paperclip size={12} /> Attachment
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Desktop Right Alignment spacer */}
                    <div className="hidden md:block flex-1"></div>

                    {/* Progress Action Button (Show only if not completed) */}
                    {task.status !== 'completed' && (
                      <button 
                        onClick={(e) => toggleProgress(e, task.id, task.status)}
                        className={`w-full md:w-auto p-2.5 md:p-2 rounded-xl md:rounded-lg transition-all duration-200 flex items-center justify-center gap-2 text-xs font-bold border ${
                          task.status === 'in_progress' 
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-500 hover:bg-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)]' 
                            : 'bg-zinc-800/80 border-zinc-700 text-zinc-300 hover:text-white hover:bg-zinc-700'
                        }`}
                      >
                        {task.status === 'in_progress' ? <><Pause size={14} strokeWidth={3} /> Pause Focus</> : <><Play size={14} strokeWidth={3} /> Start Focus</>}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>

      {/* ------------------------------------------ */}
      {/* MODAL POPUP: VIEW TASK DETAILS (Bug 2 & 3 Fix) */}
      {/* ------------------------------------------ */}
      {selectedTask && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4 sm:p-6" 
          onClick={() => setSelectedTask(null)}
        >
          {/* BUG FIX: Changed container constraints. 
            max-h-[90vh] ensures the modal never pushes past the screen height. 
            flex-col on mobile, flex-row on desktop. 
          */}
          <div 
            className="bg-zinc-950 border border-zinc-800 shadow-2xl shadow-black rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col md:flex-row overflow-hidden relative" 
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button - Top Right absolute position */}
            <button 
              onClick={() => setSelectedTask(null)}
              className="absolute top-4 right-4 z-10 p-2 bg-zinc-900 rounded-full text-zinc-400 hover:text-white hover:bg-rose-500/20 hover:border-rose-500/50 border border-transparent transition-all"
            >
              <X size={20} />
            </button>

            {/* LEFT SIDE: Task Information (Scrollable Area) */}
            <div className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar">
              <div className="flex flex-wrap items-center gap-3 mb-6 pr-8">
                <span className="px-3 py-1.5 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-lg text-xs font-bold uppercase tracking-wider">
                  {selectedTask.categories?.name || 'Uncategorized'}
                </span>
                <span className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold ${
                  checkIsOverdue(selectedTask) 
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' 
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                }`}>
                  <Calendar size={14} /> 
                  {selectedTask.due_date ? `Due: ${selectedTask.due_date}` : 'No due date'}
                </span>
                {/* Status Badge */}
                <span className={`px-3 py-1.5 rounded-lg border text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                  selectedTask.status === 'completed' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
                  selectedTask.status === 'in_progress' ? 'bg-amber-500/10 border-amber-500/30 text-amber-500' :
                  'bg-zinc-800 border-zinc-700 text-zinc-300'
                }`}>
                  {selectedTask.status === 'completed' && <CheckCircle2 size={12} />}
                  {selectedTask.status === 'in_progress' && <Play size={12} />}
                  {selectedTask.status === 'pending' && <ListTodo size={12} />}
                  {selectedTask.status.replace('_', ' ')}
                </span>
              </div>
              
              <h2 className="text-2xl md:text-3xl font-extrabold text-white mb-6 leading-tight pr-4">
                {selectedTask.title}
              </h2>
              
              <div className="mb-8">
                <h4 className="flex items-center gap-2 text-xs font-bold text-zinc-500 tracking-widest mb-4 border-b border-zinc-800 pb-2">
                  <FileText size={14} /> DETAILED DESCRIPTION
                </h4>
                {/* Bug Fix: Ensure long text wraps and doesn't break layout */}
                <div className="text-zinc-300 text-sm md:text-base whitespace-pre-wrap leading-relaxed break-words bg-zinc-900/50 p-5 rounded-2xl border border-zinc-800/50">
                  {selectedTask.description ? (
                    selectedTask.description
                  ) : (
                    <span className="italic text-zinc-600 font-medium">No description provided for this task.</span>
                  )}
                </div>
              </div>

              {selectedTask.file_url && (
                <div className="mb-6">
                  <h4 className="flex items-center gap-2 text-xs font-bold text-zinc-500 tracking-widest mb-4 border-b border-zinc-800 pb-2">
                    <Paperclip size={14} /> ATTACHED RESOURCES
                  </h4>
                  <a 
                    href={selectedTask.file_url} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="inline-flex items-center gap-3 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 px-5 py-3 rounded-xl text-sm font-bold transition-colors border border-zinc-800 hover:border-emerald-500/30 shadow-sm hover:shadow-emerald-900/20"
                  >
                    <FileText size={18} /> 
                    View Attachment File
                  </a>
                </div>
              )}
            </div>

            {/* Divider (Hidden on mobile, vertical line on desktop) */}
            <div className="hidden md:block w-px bg-zinc-800/80"></div>

            {/* RIGHT SIDE: Actions & Controls (Fixed width, won't get pushed out) */}
            <div className="w-full md:w-64 bg-zinc-900/50 p-6 md:p-8 flex flex-col gap-3 shrink-0 border-t md:border-t-0 border-zinc-800/80">
              <h4 className="text-xs font-bold text-zinc-500 tracking-widest mb-2 flex items-center gap-2">
                <Settings size={14} /> ACTIONS
              </h4>
              
              <button 
                onClick={(e) => toggleTaskStatus(e, selectedTask.id, selectedTask.status)}
                className={`w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-extrabold transition-all duration-200 ${
                  selectedTask.status === 'completed' 
                    ? 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-white border border-zinc-700' 
                    : 'bg-emerald-500 text-emerald-950 hover:bg-emerald-400 shadow-lg shadow-emerald-900/30'
                }`}
              >
                <CheckCircle2 size={18} strokeWidth={2.5} />
                {selectedTask.status === 'completed' ? 'Mark as Undone' : 'Mark Complete'}
              </button>

              {selectedTask.status !== 'completed' && (
                <button 
                  onClick={(e) => toggleProgress(e, selectedTask.id, selectedTask.status)}
                  className={`w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-extrabold transition-all duration-200 border ${
                    selectedTask.status === 'in_progress' 
                      ? 'bg-amber-500/20 text-amber-500 border-amber-500/30 hover:bg-amber-500/30' 
                      : 'bg-zinc-950 text-white border-zinc-800 hover:border-zinc-600 hover:bg-zinc-800'
                  }`}
                >
                  {selectedTask.status === 'in_progress' ? <Pause size={18} /> : <Play size={18} />}
                  {selectedTask.status === 'in_progress' ? 'Pause Focus' : 'Start Focus'}
                </button>
              )}

              <div className="w-full h-px bg-zinc-800/80 my-2"></div>

              <button 
                onClick={() => openEditModal(selectedTask)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-bold bg-zinc-950 border border-zinc-800 text-zinc-300 hover:bg-zinc-800 hover:text-white transition-all duration-200"
              >
                <Pencil size={18} /> Edit Task
              </button>

              <button 
                onClick={(e) => deleteTask(e, selectedTask.id)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-bold bg-zinc-950 border border-rose-900/30 text-rose-500 hover:bg-rose-500/10 hover:border-rose-500/50 transition-all duration-200 mt-auto"
              >
                <Trash2 size={18} /> Delete Task
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ------------------------------------------ */}
      {/* MODAL FORM: ADD / EDIT TASK */}
      {/* ------------------------------------------ */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[110] p-4 sm:p-6">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar shadow-2xl shadow-black flex flex-col">
            
            {/* Form Header */}
            <div className="flex justify-between items-center p-6 border-b border-zinc-800/80 sticky top-0 bg-zinc-950/95 backdrop-blur z-10">
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-zinc-950 shadow-md ${editingTaskId ? 'bg-amber-400 shadow-amber-500/20' : 'bg-emerald-500 shadow-emerald-500/20'}`}>
                  {editingTaskId ? <Pencil size={16} strokeWidth={3} /> : <Plus size={18} strokeWidth={3} />}
                </div>
                <h3 className="text-xl font-extrabold text-white tracking-wide">
                  {editingTaskId ? 'Edit Task Info' : 'Create New Task'}
                </h3>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)} 
                className="text-zinc-500 hover:text-rose-400 transition-colors p-2 rounded-full hover:bg-zinc-900"
              >
                <X size={24} />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleSubmitTask} className="p-6 md:p-8 space-y-8 flex-1">
              
              {/* Task Title Input */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 tracking-wider mb-3">
                  TASK TITLE <span className="text-rose-500">*</span>
                </label>
                <input 
                  required 
                  type="text" 
                  value={title} 
                  onChange={(e) => setTitle(e.target.value)} 
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-5 py-4 text-zinc-100 font-medium placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all shadow-inner" 
                  placeholder="What needs to be accomplished?" 
                  autoFocus
                />
              </div>

              {/* Description Input */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 tracking-wider mb-3">
                  DESCRIPTION / NOTES
                </label>
                <textarea 
                  value={description} 
                  onChange={(e) => setDescription(e.target.value)} 
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-5 py-4 text-zinc-100 font-medium placeholder:text-zinc-600 h-32 resize-none focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 transition-all custom-scrollbar shadow-inner" 
                  placeholder="Provide detailed instructions or notes here..." 
                />
              </div>

              {/* Grid Layout for Category & Due Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Category Selection */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 tracking-wider mb-3">
                    PROJECT CATEGORY <span className="text-rose-500">*</span>
                  </label>
                  {!isAddingCategory ? (
                    <div className="space-y-3">
                      <div className="relative">
                        <select 
                          required 
                          value={categoryId} 
                          onChange={(e) => setCategoryId(e.target.value)} 
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-5 py-4 text-zinc-100 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 appearance-none shadow-inner cursor-pointer"
                        >
                          <option value="" disabled className="text-zinc-600">Select an existing category...</option>
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>{cat.name}</option>
                          ))}
                        </select>
                        <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none text-zinc-500">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                        </div>
                      </div>
                      <button 
                        type="button" 
                        onClick={() => setIsAddingCategory(true)} 
                        className="text-sm text-emerald-400 hover:text-emerald-300 font-bold transition-colors inline-flex items-center gap-1"
                      >
                        <Plus size={14} strokeWidth={3} /> Create New Category
                      </button>
                    </div>
                  ) : (
                    <div className="bg-zinc-900 border border-emerald-500/30 p-2 rounded-xl flex gap-2 shadow-inner">
                      <input 
                        type="text" 
                        value={newCategoryName} 
                        onChange={(e) => setNewCategoryName(e.target.value)} 
                        placeholder="New category name..." 
                        className="flex-1 bg-transparent px-3 py-2 text-sm text-zinc-100 font-medium focus:outline-none placeholder:text-zinc-600" 
                        autoFocus 
                      />
                      <button 
                        type="button" 
                        onClick={handleAddNewCategory} 
                        className="bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold px-4 rounded-lg text-sm transition-colors shadow-md"
                      >
                        Save
                      </button>
                      <button 
                        type="button" 
                        onClick={() => setIsAddingCategory(false)} 
                        className="text-zinc-500 hover:text-rose-400 px-2 rounded-lg hover:bg-zinc-800 transition-colors"
                      >
                        <X size={18}/>
                      </button>
                    </div>
                  )}
                </div>

                {/* Due Date Input */}
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 tracking-wider mb-3">
                    DEADLINE <span className="text-rose-500">*</span>
                  </label>
                  <input 
                    required
                    type="date" 
                    value={dueDate} 
                    onChange={(e) => setDueDate(e.target.value)} 
                    style={{ colorScheme: 'dark' }}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-5 py-4 text-zinc-100 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500 shadow-inner cursor-pointer" 
                  />
                </div>
              </div>

              {/* File Attachment Upload Area */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 tracking-wider mb-3">
                  FILE ATTACHMENT
                </label>
                <div className="flex items-center justify-center w-full">
                  <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-zinc-800 border-dashed rounded-2xl cursor-pointer bg-zinc-900/50 hover:bg-zinc-900 hover:border-emerald-500/50 transition-all group">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <div className="p-3 bg-zinc-950 rounded-full mb-3 group-hover:scale-110 group-hover:bg-emerald-500/10 transition-all">
                        <Paperclip className="w-5 h-5 text-zinc-500 group-hover:text-emerald-400" />
                      </div>
                      <p className="text-sm font-medium text-zinc-400 group-hover:text-zinc-300">
                        {file ? (
                          <span className="text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                            Selected: {file.name}
                          </span>
                        ) : (
                          <>Click to upload file <span className="text-zinc-600 font-normal">(optional)</span></>
                        )}
                      </p>
                    </div>
                    <input 
                      type="file" 
                      className="hidden" 
                      onChange={(e) => setFile(e.target.files ? e.target.files[0] : null)} 
                    />
                  </label>
                </div>
              </div>

              {/* Subtasks Section */}
              <div className="pt-4 border-t border-zinc-800/50">
                <label className="flex items-center gap-1.5 text-xs font-bold text-zinc-500 tracking-wider mb-4">
                  CHECKLIST / SUBTASKS
                </label>
                <div className="space-y-3 mb-4">
                  {subtasks.map((sub, idx) => (
                    <div key={idx} className="flex gap-3 items-center bg-zinc-900/50 p-1.5 rounded-xl border border-zinc-800/80 focus-within:border-emerald-500/50 focus-within:ring-1 focus-within:ring-emerald-500/50 transition-all">
                      <div className="pl-3 text-zinc-600">
                        <CheckCircle2 size={16} />
                      </div>
                      <input 
                        type="text" 
                        value={sub.title} 
                        onChange={(e) => handleSubtaskChange(idx, e.target.value)} 
                        className="flex-1 bg-transparent px-2 py-2 text-sm text-zinc-100 font-medium focus:outline-none placeholder:text-zinc-600" 
                        placeholder={`Action step ${idx + 1}...`} 
                      />
                      {subtasks.length > 1 && (
                        <button 
                          type="button" 
                          onClick={() => removeSubtaskField(idx)} 
                          className="p-2 text-zinc-600 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors"
                        >
                          <X size={16} strokeWidth={3} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button 
                  type="button" 
                  onClick={handleAddSubtaskField} 
                  className="text-sm text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 transition-colors font-bold bg-emerald-500/10 px-4 py-2 rounded-xl border border-emerald-500/20 hover:bg-emerald-500/20"
                >
                  <Plus size={16} strokeWidth={3} /> Add Subtask Step
                </button>
              </div>
              
              {/* Spacer before footer */}
              <div className="h-4"></div>
            </form>

            {/* Form Actions Footer */}
            <div className="p-6 border-t border-zinc-800/80 bg-zinc-950 flex flex-col-reverse md:flex-row gap-3 md:justify-end sticky bottom-0 z-10">
              <button 
                type="button" 
                onClick={() => setIsModalOpen(false)} 
                className="w-full md:w-auto px-6 py-3.5 rounded-xl font-bold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:border-zinc-700 transition-all"
              >
                Cancel
              </button>
              <button 
                type="submit" 
                onClick={handleSubmitTask}
                disabled={isUploading} 
                className="w-full md:w-auto bg-emerald-500 text-emerald-950 px-8 py-3.5 rounded-xl font-extrabold hover:bg-emerald-400 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/30"
              >
                {isUploading ? (
                  <>
                    <span className="w-5 h-5 border-2 border-emerald-950/20 border-t-emerald-950 rounded-full animate-spin"></span>
                    Saving Task...
                  </>
                ) : editingTaskId ? (
                  <>
                    <Pencil size={18} strokeWidth={2.5} />
                    Save Changes
                  </>
                ) : (
                  <>
                    <Check size={18} strokeWidth={3} />
                    Create Task
                  </>
                )}
              </button>
            </div>
            
          </div>
        </div>
      )}

      {/* Global Styles (Injected specific styling for Webkit Scrollbar support if needed) */}
      <style dangerouslySetInnerHTML={{__html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent; 
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #3f3f46; 
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #52525b; 
        }
      `}} />
    </div>
  )
}