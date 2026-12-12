import {Module} from '@nestjs/common';
import {PrismaModule} from '../prisma.ts';
import {NewsController} from '../news.ts';
import {NewsIngestionService} from '../news-ingestion.ts';

/** News owns its controller and single scheduler. The Prisma connection is
 * shared with the rest of the application, not instantiated per feature. */
@Module({imports:[PrismaModule],controllers:[NewsController],providers:[NewsIngestionService],exports:[NewsIngestionService]})
export class NewsModule {}
