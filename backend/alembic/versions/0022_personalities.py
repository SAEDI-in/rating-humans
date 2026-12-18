"""Cache Wikidata profiles and scope votes to their unordered pair."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision = '0022'
down_revision = '0021'


def upgrade():
    op.create_table('personalities',
                    sa.Column('id', sa.String(20), primary_key=True),
                    sa.Column('name', sa.String(300), nullable=False),
                    sa.Column('data', JSONB, nullable=False),
                    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False))
    op.add_column('human_votes', sa.Column('pair', sa.String(41), server_default='messi:ronaldo', nullable=False))
    op.drop_constraint('uq_human_vote_identity_category', 'human_votes', type_='unique')
    op.create_unique_constraint('uq_human_vote_pair', 'human_votes', ['pair', 'identity_id', 'category'])
    op.create_index('ix_human_ratings_player', 'human_ratings', ['player'])


def downgrade():
    op.drop_index('ix_human_ratings_player', table_name='human_ratings')
    op.execute("DELETE FROM human_votes WHERE pair <> 'messi:ronaldo'")
    op.drop_constraint('uq_human_vote_pair', 'human_votes', type_='unique')
    op.create_unique_constraint('uq_human_vote_identity_category', 'human_votes', ['identity_id', 'category'])
    op.drop_column('human_votes', 'pair')
    op.drop_table('personalities')
