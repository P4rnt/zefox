package app.blockit.focus

import android.app.Application
import androidx.room.Room
import app.blockit.focus.data.BlockitDatabase

class BlockitApplication : Application() {
    val database: BlockitDatabase by lazy {
        Room.databaseBuilder(applicationContext, BlockitDatabase::class.java, "blockit-local.db").build()
    }
}
