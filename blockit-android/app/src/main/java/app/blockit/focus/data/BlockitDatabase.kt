package app.blockit.focus.data

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "focus_sessions")
data class FocusSessionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val startedAtEpochMs: Long,
    val endedAtEpochMs: Long? = null,
    val plannedDurationMs: Long,
    val mode: String,
    val completed: Boolean = false
)

@Entity(tableName = "app_rules")
data class AppRuleEntity(
    @PrimaryKey val packageName: String,
    val appLabel: String,
    val isBlocked: Boolean,
    val updatedAtEpochMs: Long
)

@Entity(tableName = "routines")
data class RoutineEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val name: String,
    val startMinuteOfDay: Int,
    val endMinuteOfDay: Int,
    val weekdaysIso: String,
    val enabled: Boolean = true,
    val createdAtEpochMs: Long
)

@Entity(tableName = "habits")
data class HabitEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val title: String,
    val createdAtEpochMs: Long,
    val archived: Boolean = false
)

@Entity(tableName = "habit_completions", primaryKeys = ["habitId", "localDate"])
data class HabitCompletionEntity(
    val habitId: Long,
    val localDate: String,
    val completedAtEpochMs: Long
)

@Dao
interface BlockitDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveSession(session: FocusSessionEntity): Long

    @Update
    suspend fun updateSession(session: FocusSessionEntity)

    @Query("SELECT * FROM focus_sessions ORDER BY startedAtEpochMs DESC")
    fun observeSessions(): Flow<List<FocusSessionEntity>>

    @Query("SELECT * FROM app_rules ORDER BY appLabel COLLATE NOCASE")
    fun observeAppRules(): Flow<List<AppRuleEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveAppRule(rule: AppRuleEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveRoutine(routine: RoutineEntity): Long

    @Query("SELECT * FROM routines WHERE enabled = 1")
    fun observeEnabledRoutines(): Flow<List<RoutineEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun saveHabit(habit: HabitEntity): Long

    @Query("SELECT * FROM habits WHERE archived = 0 ORDER BY createdAtEpochMs DESC")
    fun observeHabits(): Flow<List<HabitEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun completeHabit(completion: HabitCompletionEntity)

    @Query("SELECT * FROM habit_completions WHERE habitId = :habitId ORDER BY localDate DESC")
    fun observeHabitCompletions(habitId: Long): Flow<List<HabitCompletionEntity>>

    @Query("SELECT * FROM habit_completions WHERE localDate = :localDate")
    fun observeCompletionsForDate(localDate: String): Flow<List<HabitCompletionEntity>>

    @Query("DELETE FROM habit_completions WHERE habitId = :habitId AND localDate = :localDate")
    suspend fun removeHabitCompletion(habitId: Long, localDate: String)
}

@Database(
    entities = [FocusSessionEntity::class, AppRuleEntity::class, RoutineEntity::class, HabitEntity::class, HabitCompletionEntity::class],
    version = 1,
    exportSchema = false
)
abstract class BlockitDatabase : RoomDatabase() {
    abstract fun blockitDao(): BlockitDao
}
