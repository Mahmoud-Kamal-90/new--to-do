document.addEventListener('DOMContentLoaded', () => {
    // === TASKS LOGIC ===
    let tasks = JSON.parse(localStorage.getItem('snapwebTasks')) || [];
    let currentFilter = 'all';

    const taskForm = document.getElementById('task-form');
    const tasksGrid = document.getElementById('tasks-grid');
    const filterBtns = document.querySelectorAll('.filter-btn');
    
    const editModal = document.getElementById('edit-modal');
    const closeModalBtn = document.querySelector('.close-modal');
    const editForm = document.getElementById('edit-task-form');

    const saveTasks = () => {
        localStorage.setItem('snapwebTasks', JSON.stringify(tasks));
        renderTasks();
    };

    const renderTasks = () => {
        tasksGrid.innerHTML = '';
        let filteredTasks = tasks;
        if (currentFilter !== 'all') {
            filteredTasks = tasks.filter(t => t.status === currentFilter);
        }

        if (filteredTasks.length === 0) {
            tasksGrid.innerHTML = `<div style="color: var(--text-muted); grid-column: 1/-1; text-align: center; padding: 2.5rem;">No tasks found. Add a new task!</div>`;
            return;
        }

        filteredTasks.forEach(task => {
            const card = document.createElement('div');
            card.className = `task-card status-${task.status}`;
            
            let statusText = 'Pending';
            let badgeClass = 'badge-pending';
            if (task.status === 'working') { statusText = 'Working Now'; badgeClass = 'badge-working'; }
            if (task.status === 'finished') { statusText = 'Finished'; badgeClass = 'badge-finished'; }

            card.innerHTML = `
                <div class="card-header">
                    <h3>${task.companyName}</h3>
                    <span class="badge ${badgeClass}">${statusText}</span>
                </div>
                <div class="card-body">
                    <div class="info-row"><i class='bx bx-user'></i> ${task.contactPerson}</div>
                    <div class="info-row"><i class='bx bx-phone'></i> ${task.phoneNumber}</div>
                    ${task.companyLink ? `<div class="info-row"><i class='bx bx-link'></i> <a href="${task.companyLink}" target="_blank">${task.companyLink.replace(/^https?:\/\//,'')}</a></div>` : ''}
                    <div class="details-section">
                        ${task.notes ? `<p><strong>Notes:</strong> ${task.notes}</p>` : '<p style="color:var(--text-muted);font-style:italic">No additional notes</p>'}
                    </div>
                </div>
                <div class="card-footer">
                    <button class="action-btn edit-btn" onclick="openEditModal('${task.id}')"><i class='bx bx-edit-alt'></i> Edit</button>
                    ${task.status !== 'working' ? `<button class="action-btn work-btn" onclick="updateStatus('${task.id}', 'working')"><i class='bx bx-play-circle'></i> Work</button>` : ''}
                    ${task.status !== 'finished' ? `<button class="action-btn finish-btn" onclick="updateStatus('${task.id}', 'finished')"><i class='bx bx-check-double'></i> Finish</button>` : ''}
                    ${task.status === 'finished' ? `<button class="action-btn" onclick="updateStatus('${task.id}', 'pending')"><i class='bx bx-reset'></i> Reopen</button>` : ''}
                    <button class="action-btn delete-btn" onclick="deleteTask('${task.id}')"><i class='bx bx-trash'></i> Delete</button>
                </div>
            `;
            tasksGrid.appendChild(card);
        });
    };

    taskForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const newTask = {
            id: Date.now().toString(),
            companyName: document.getElementById('companyName').value,
            contactPerson: document.getElementById('contactPerson').value,
            phoneNumber: document.getElementById('phoneNumber').value,
            companyLink: document.getElementById('companyLink').value,
            notes: document.getElementById('notes').value,
            status: 'pending'
        };
        tasks.unshift(newTask);
        saveTasks();
        taskForm.reset();
    });

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.dataset.filter;
            renderTasks();
        });
    });

    window.updateStatus = (id, newStatus) => {
        const task = tasks.find(t => t.id === id);
        if (task) { task.status = newStatus; saveTasks(); }
    };
    window.deleteTask = (id) => {
        if(confirm('Delete this task?')) { tasks = tasks.filter(t => t.id !== id); saveTasks(); }
    };
    window.openEditModal = (id) => {
        const task = tasks.find(t => t.id === id);
        if (task) {
            document.getElementById('edit-taskId').value = task.id;
            document.getElementById('edit-companyName').value = task.companyName;
            document.getElementById('edit-contactPerson').value = task.contactPerson;
            document.getElementById('edit-phoneNumber').value = task.phoneNumber;
            document.getElementById('edit-companyLink').value = task.companyLink || '';
            editModal.classList.add('show');
        }
    };
    closeModalBtn.addEventListener('click', () => editModal.classList.remove('show'));
    window.addEventListener('click', (e) => { if (e.target === editModal) editModal.classList.remove('show'); });
    editForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-taskId').value;
        const taskIndex = tasks.findIndex(t => t.id === id);
        if (taskIndex !== -1) {
            tasks[taskIndex].companyName = document.getElementById('edit-companyName').value;
            tasks[taskIndex].contactPerson = document.getElementById('edit-contactPerson').value;
            tasks[taskIndex].phoneNumber = document.getElementById('edit-phoneNumber').value;
            tasks[taskIndex].companyLink = document.getElementById('edit-companyLink').value;
            saveTasks();
            editModal.classList.remove('show');
        }
    });

    // === CALENDAR LOGIC ===
    const calendarDays = document.getElementById('calendar-days');
    const monthYearDisplay = document.getElementById('current-month-year');
    const prevMonthBtn = document.getElementById('prev-month');
    const nextMonthBtn = document.getElementById('next-month');
    
    const editorSection = document.getElementById('selected-day-editor');
    const dateDisplay = document.getElementById('selected-date-display');
    const noteInput = document.getElementById('day-notes-input');
    const saveNoteBtn = document.getElementById('save-day-note-btn');
    
    const eventsListContainer = document.getElementById('calendar-events-list');

    let calNotes = JSON.parse(localStorage.getItem('snapwebDayNotes')) || {};
    let date = new Date();
    let currentYear = date.getFullYear();
    let currentMonth = date.getMonth();
    let selectedDateString = null;

    const renderEventsList = () => {
        if (!eventsListContainer) return;
        eventsListContainer.innerHTML = '';
        
        const noteDates = Object.keys(calNotes).sort((a,b) => new Date(a) - new Date(b));
        
        if (noteDates.length === 0) {
            eventsListContainer.innerHTML = `<div style="color: var(--text-muted); text-align: center; padding: 1rem; font-size: 0.9rem;">No calendar notes saved yet. Click on a day to add a note!</div>`;
            return;
        }

        noteDates.forEach(dateStr => {
            const noteText = calNotes[dateStr];
            if (!noteText || noteText.trim() === '') return;

            const el = document.createElement('div');
            el.className = 'event-item';
            
            const [y, m, d] = dateStr.split('-');
            const dateObj = new Date(y, m - 1, d);
            
            const nicelyFormatted = dateObj.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });

            el.innerHTML = `
                <h4><i class='bx bx-calendar-star'></i> ${nicelyFormatted}</h4>
                <p>${noteText}</p>
                <i class='bx bx-trash event-delete' onclick="deleteCalendarNote('${dateStr}')"></i>
            `;
            eventsListContainer.appendChild(el);
        });
    };

    window.deleteCalendarNote = (dateStr) => {
        if(confirm('Remove note for this date?')) {
            delete calNotes[dateStr];
            localStorage.setItem('snapwebDayNotes', JSON.stringify(calNotes));
            renderCalendar();
            renderEventsList();
            if (selectedDateString === dateStr) {
                noteInput.value = '';
            }
        }
    };

    const renderCalendar = () => {
        calendarDays.innerHTML = '';
        const firstDay = new Date(currentYear, currentMonth, 1).getDay();
        const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
        
        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        monthYearDisplay.textContent = `${monthNames[currentMonth]} ${currentYear}`;

        for (let i = 0; i < firstDay; i++) {
            calendarDays.appendChild(document.createElement('div'));
        }

        const today = new Date();

        for (let i = 1; i <= daysInMonth; i++) {
            const dayCell = document.createElement('div');
            dayCell.className = 'day-cell';
            dayCell.textContent = i;
            
            const cellDateStr = `${currentYear}-${String(currentMonth+1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
            
            if (i === today.getDate() && currentMonth === today.getMonth() && currentYear === today.getFullYear()) {
                dayCell.classList.add('today');
            }

            if (calNotes[cellDateStr] && calNotes[cellDateStr].trim() !== '') {
                dayCell.classList.add('has-note');
            }

            if (selectedDateString === cellDateStr) {
                dayCell.classList.add('selected');
            }

            dayCell.addEventListener('click', () => {
                document.querySelectorAll('.day-cell').forEach(c => c.classList.remove('selected'));
                dayCell.classList.add('selected');
                selectedDateString = cellDateStr;
                
                editorSection.style.display = 'block';
                dateDisplay.textContent = new Date(currentYear, currentMonth, i).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
                noteInput.value = calNotes[cellDateStr] || '';
            });

            calendarDays.appendChild(dayCell);
        }
    };

    prevMonthBtn.addEventListener('click', () => {
        currentMonth--;
        if (currentMonth < 0) { currentMonth = 11; currentYear--; }
        renderCalendar();
    });

    nextMonthBtn.addEventListener('click', () => {
        currentMonth++;
        if (currentMonth > 11) { currentMonth = 0; currentYear++; }
        renderCalendar();
    });

    saveNoteBtn.addEventListener('click', () => {
        if (!selectedDateString) return;
        const note = noteInput.value.trim();
        if (note === '') {
            delete calNotes[selectedDateString];
        } else {
            calNotes[selectedDateString] = note;
        }
        localStorage.setItem('snapwebDayNotes', JSON.stringify(calNotes));
        renderCalendar();
        renderEventsList();
        
        saveNoteBtn.innerHTML = "<i class='bx bx-check'></i> Saved!";
        saveNoteBtn.style.backgroundColor = "var(--success)";
        saveNoteBtn.style.color = "white";
        saveNoteBtn.style.borderColor = "var(--success)";
        
        setTimeout(() => {
            saveNoteBtn.innerHTML = "<i class='bx bx-save'></i> Save Note";
            saveNoteBtn.style.backgroundColor = "transparent";
            saveNoteBtn.style.color = "var(--accent)";
            saveNoteBtn.style.borderColor = "var(--accent)";
        }, 1500);
    });

    renderTasks();
    renderCalendar();
    renderEventsList();
});
